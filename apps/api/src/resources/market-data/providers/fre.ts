import type { Capital, Observation, Security } from "@carteira/contracts/market-data";
import { decimal } from "@carteira/valuation/decimal";
import { readCvmRows, type CvmRow } from "./cvm-csv.js";
import { withCvmArchive } from "./cvm-files.js";

function count(value: string | undefined) {
  if (!value || !/^\d+$/.test(value))
    throw new Error("Quantidade FRE sem unidade inteira reconciliada.");
  return decimal(value);
}

export function capitalFromFreRows(
  rows: { documents: CvmRow[]; capital: CvmRow[]; positions: CvmRow[] },
  security: Security,
  url: string,
  fetchedAt: string,
): Capital | null {
  const documents = rows.documents
    .filter(
      (row) =>
        row.CNPJ_CIA === security.cnpj &&
        Number(row.CD_CVM) === security.cvmCode &&
        row.DT_RECEB <= fetchedAt.slice(0, 10),
    )
    .sort((a, b) => b.DT_RECEB.localeCompare(a.DT_RECEB) || Number(b.VERSAO) - Number(a.VERSAO));
  const document = documents[0];
  if (!document) return null;
  const sameDocument = (row: CvmRow) =>
    row.CNPJ_Companhia === security.cnpj &&
    row.ID_Documento === document.ID_DOC &&
    row.Versao === document.VERSAO;
  const capital = rows.capital.filter(
    (row) => sameDocument(row) && row.Tipo_Capital === "Capital Integralizado",
  );
  const positions = rows.positions.filter(
    (row) =>
      sameDocument(row) &&
      /^Ações (?:em )?Tesouraria$/i.test(row.Acionista) &&
      !row.ID_Acionista_Relacionado,
  );
  if (capital.length !== 1 || positions.length !== 1) return null;
  const issued = count(capital[0].Quantidade_Total_Acoes);
  const treasury = count(positions[0].Quantidade_Total_Acoes_Circulacao);
  if (
    !issued.eq(
      count(capital[0].Quantidade_Acoes_Ordinarias).plus(
        count(capital[0].Quantidade_Acoes_Preferenciais),
      ),
    ) ||
    !treasury.eq(
      count(positions[0].Quantidade_Acao_Ordinaria_Circulacao).plus(
        count(positions[0].Quantidade_Acao_Preferencial_Circulacao),
      ),
    ) ||
    issued.lte(treasury)
  )
    return null;
  const make = (value: string, criterion: string): Observation => ({
    value,
    source: "CVM · FRE · publicação",
    url,
    period: document.DT_RECEB,
    fetchedAt,
    version: `FRE ${document.DT_REFER} v${document.VERSAO}; documento ${document.ID_DOC}; publicação ${document.DT_RECEB}`,
    criterion: `${criterion} Quantidade em unidades, conciliada com ON + PN no mesmo documento. Posição informada no FRE ${document.DT_REFER}, recebido em ${document.DT_RECEB}; a data exibida é a publicação, não a data de cada operação.`,
    unit: "shares",
    revised: Number(document.VERSAO) > 1,
  });
  return {
    issued: make(issued.toFixed(), "Capital integralizado, todas as classes."),
    treasury: make(
      treasury.toFixed(),
      "Tesouraria da própria companhia; exclui tesourarias de acionistas relacionados. Não é free float.",
    ),
  };
}

export async function importFreCapital(security: Security, year: number): Promise<Capital | null> {
  const url = `https://dados.cvm.gov.br/dados/CIA_ABERTA/DOC/FRE/DADOS/fre_cia_aberta_${year}.zip`;
  return withCvmArchive(url, async (file, fetchedAt) => {
    const rows = { documents: [] as CvmRow[], capital: [] as CvmRow[], positions: [] as CvmRow[] };
    await readCvmRows(
      file,
      new Set([
        `fre_cia_aberta_${year}.csv`,
        `fre_cia_aberta_capital_social_${year}.csv`,
        `fre_cia_aberta_posicao_acionaria_${year}.csv`,
      ]),
      (row, name) => {
        if (row.CNPJ_CIA !== security.cnpj && row.CNPJ_Companhia !== security.cnpj) return;
        if (name.includes("capital_social")) rows.capital.push(row);
        else if (name.includes("posicao_acionaria")) {
          if (/tesouraria/i.test(row.Acionista) && !row.ID_Acionista_Relacionado)
            rows.positions.push(row);
        } else rows.documents.push(row);
      },
      true,
    );
    return capitalFromFreRows(rows, security, url, fetchedAt);
  });
}

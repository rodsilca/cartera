import { serializeCvm, withCvmArchive } from "./cvm-files.js";
import { readCvmRows } from "./cvm-csv.js";
import { importFreCapital } from "./fre.js";
import { decimal } from "@carteira/valuation/decimal";
import type { AnnualProfit, Capital, Observation, Security } from "@carteira/contracts/market-data";
import { cvmProfile, capitalUnitIssue } from "./cvm-profiles.js";

export type CvmRow = Record<string, string>;
type Candidate = {
  year: number;
  observation: Observation;
  disclosedAt: string;
  reference: string;
  version: number;
};
export type CvmImport = {
  profits: AnnualProfit[];
  capital: Capital;
  observations: { kind: string; observation: Observation }[];
  issues: string[];
  firstYear: number;
  lastYear: number;
};

export function cvmArchiveUrl(year: number) {
  return `https://dados.cvm.gov.br/dados/CIA_ABERTA/DOC/DFP/DADOS/dfp_cia_aberta_${year}.zip`;
}

export function profitFromCvmRow(
  row: CvmRow,
  security: Security,
  year: number,
  fetchedAt: string,
  disclosedAt: string,
): Candidate | null {
  if (
    Number(row.CD_CVM) !== security.cvmCode ||
    row.CNPJ_CIA !== security.cnpj ||
    (cvmProfile(security).profitAccount
      ? row.CD_CONTA !== cvmProfile(security).profitAccount
      : !/^3\.\d{2}$/.test(row.CD_CONTA ?? "") ||
        !/^Lucro.?Prejuízo Consolidado do Período$/i.test(row.DS_CONTA ?? ""))
  )
    return null;
  if (!/consolidado/i.test(row.GRUPO_DFP ?? "") || !/lucro|preju[ií]zo/i.test(row.DS_CONTA ?? ""))
    return null;
  if (!/per[ií]odo|exerc[ií]cio|consolidado/i.test(row.DS_CONTA ?? "")) return null;
  const periodYear = Number(row.DT_FIM_EXERC?.slice(0, 4));
  if (row.DT_INI_EXERC !== `${periodYear}-01-01` || row.DT_FIM_EXERC !== `${periodYear}-12-31`)
    return null;
  if (row.DT_FIM_EXERC >= fetchedAt.slice(0, 10) || disclosedAt > fetchedAt.slice(0, 10))
    return null;
  if (row.MOEDA !== "REAL" || !["MIL", "UNIDADE"].includes(row.ESCALA_MOEDA))
    throw new Error(`DFP ${year}: moeda/escala não suportada para ${security.companyName}.`);
  if (!row.VL_CONTA?.trim()) return null;
  const value = decimal(row.VL_CONTA)
    .times(row.ESCALA_MOEDA === "MIL" ? 1000 : 1)
    .toFixed();
  return {
    year: periodYear,
    disclosedAt,
    reference: row.DT_REFER,
    version: Number(row.VERSAO),
    observation: {
      value,
      source: "CVM · DFP consolidada",
      url: cvmArchiveUrl(year),
      period: String(periodYear),
      fetchedAt,
      version: `DFP ${row.DT_REFER} v${row.VERSAO}; divulgação ${disclosedAt}`,
      criterion: `Conta ${row.CD_CONTA}: ${row.DS_CONTA}. Consolidado total, incluindo não controladores. ${row.ESCALA_MOEDA === "MIL" ? "R$ mil convertidos para reais." : "Reais."} ${row.ORDEM_EXERC === "PENÚLTIMO" ? "Comparativo divulgado posteriormente." : "Exercício do documento."}`,
      unit: "BRL",
      revised: Number(row.VERSAO) > 1,
    },
  };
}

export function capitalFromCvmRow(
  row: CvmRow,
  security: Security,
  year: number,
  fetchedAt: string,
): Capital | null {
  if (row.CNPJ_CIA !== security.cnpj || row.DT_REFER >= fetchedAt.slice(0, 10)) return null;
  if (!cvmProfile(security).capitalUnitVerified) throw new Error(capitalUnitIssue);
  const make = (field: string, criterion: string): Observation | null => {
    if (!row[field]?.trim()) return null;
    const value = decimal(row[field]);
    if (!value.isInteger() || value.lt(0))
      throw new Error("Composição do capital com quantidade inválida.");
    return {
      value: value.toFixed(),
      source: "CVM · composição do capital",
      url: cvmArchiveUrl(year),
      period: row.DT_REFER,
      fetchedAt,
      version: `DFP ${row.DT_REFER} v${row.VERSAO}`,
      criterion,
      unit: "shares",
      revised: Number(row.VERSAO) > 1,
    };
  };
  return {
    issued: make(
      "QT_ACAO_TOTAL_CAP_INTEGR",
      "Total de ações do capital integralizado, todas as classes.",
    ),
    treasury: make(
      "QT_ACAO_TOTAL_TESOURO",
      "Total de ações em tesouraria, todas as classes. Excluído do denominador.",
    ),
  };
}

export function importCvm(security: Security, _force = false): Promise<CvmImport> {
  return serializeCvm(() => importCompanyCvm(security));
}

async function importCompanyCvm(security: Security): Promise<CvmImport> {
  const firstYear = Number(process.env.CVM_FIRST_YEAR ?? 2021);
  const today = new Date();
  const lastYear = today.getUTCFullYear();
  if (!Number.isInteger(firstYear) || firstYear < 2010 || firstYear > lastYear)
    throw new Error("CVM_FIRST_YEAR deve estar entre 2010 e o ano atual.");
  const candidates: Candidate[] = [];
  const capitals: Capital[] = [];
  const observations: CvmImport["observations"] = [];
  const issues: string[] = [];
  if (!cvmProfile(security).capitalUnitVerified) issues.push(capitalUnitIssue);
  for (let year = firstYear; year <= lastYear; year++) {
    try {
      await withCvmArchive(cvmArchiveUrl(year), async (filePath, fetchedAt) => {
        const companyRows: CvmRow[] = [];
        const metadata = new Map<string, CvmRow>();
        await readCvmRows(
          filePath,
          new Set([
            `dfp_cia_aberta_${year}.csv`,
            `dfp_cia_aberta_DRE_con_${year}.csv`,
            `dfp_cia_aberta_composicao_capital_${year}.csv`,
          ]),
          (row, fileName) => {
            if (row.CNPJ_CIA !== security.cnpj) return;
            if (fileName === `dfp_cia_aberta_${year}.csv`)
              metadata.set(`${row.DT_REFER}:${row.VERSAO}`, row);
            else companyRows.push({ ...row, fileName });
          },
        );
        for (const row of companyRows) {
          const document = metadata.get(`${row.DT_REFER}:${row.VERSAO}`);
          if (
            !document ||
            Number(document.CD_CVM) !== security.cvmCode ||
            document.DT_RECEB > today.toISOString().slice(0, 10)
          )
            continue;
          if (row.fileName.includes("DRE_con")) {
            const candidate = profitFromCvmRow(
              row,
              security,
              year,
              today.toISOString(),
              document.DT_RECEB,
            );
            if (candidate && candidate.year >= firstYear) {
              candidate.observation.fetchedAt = fetchedAt;
              candidates.push(candidate);
              observations.push({ kind: "profit", observation: candidate.observation });
            }
          } else {
            if (!cvmProfile(security).capitalUnitVerified) continue;
            let capital: Capital | null = null;
            try {
              capital = capitalFromCvmRow(row, security, year, fetchedAt);
            } catch (error) {
              issues.push(
                `CVM ${year}: capital histórico rejeitado: ${error instanceof Error ? error.message : "dado incompatível"}`,
              );
            }
            if (capital) {
              capitals.push(capital);
              if (capital.issued)
                observations.push({ kind: "issued", observation: capital.issued });
              if (capital.treasury)
                observations.push({ kind: "treasury", observation: capital.treasury });
            }
          }
        }
      });
    } catch (error) {
      issues.push(
        error instanceof Error
          ? `CVM ${year}: ${error.message}`
          : `CVM ${year}: falha de importação.`,
      );
    }
  }
  candidates.sort(
    (a, b) =>
      b.disclosedAt.localeCompare(a.disclosedAt) ||
      b.reference.localeCompare(a.reference) ||
      b.version - a.version,
  );
  const selected = new Map<number, AnnualProfit>();
  for (const candidate of candidates) {
    if (selected.has(candidate.year)) continue;
    const differs = candidates.some(
      (other) =>
        other.year === candidate.year && other.observation.value !== candidate.observation.value,
    );
    selected.set(candidate.year, {
      year: candidate.year,
      profit: { ...candidate.observation, revised: candidate.observation.revised || differs },
    });
  }
  try {
    const latest = await importFreCapital(security, lastYear);
    if (latest) {
      capitals.push(latest);
      const unitIssueIndex = issues.indexOf(capitalUnitIssue);
      if (unitIssueIndex >= 0) issues.splice(unitIssueIndex, 1);
    } else
      issues.push(
        "CVM FRE: capital recente não reconciliado; confira a referência anual ou informe o líquido manualmente.",
      );
  } catch (error) {
    issues.push(
      error instanceof Error
        ? `CVM FRE: ${error.message}`
        : "CVM FRE: falha na consulta de capital recente.",
    );
  }
  capitals.sort(
    (a, b) =>
      (b.issued?.period ?? b.treasury?.period ?? "").localeCompare(
        a.issued?.period ?? a.treasury?.period ?? "",
      ) ||
      (b.issued?.version ?? "").localeCompare(a.issued?.version ?? "", undefined, {
        numeric: true,
      }),
  );
  for (const kind of ["issued", "treasury"] as const) {
    const observation = capitals[0]?.[kind];
    if (observation) observations.push({ kind, observation });
  }
  return {
    profits: [...selected.values()].sort((a, b) => a.year - b.year),
    capital: capitals[0] ?? { issued: null, treasury: null },
    observations,
    issues,
    firstYear,
    lastYear,
  };
}

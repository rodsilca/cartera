import { expect, it } from "vitest";
import { findSecurity } from "@carteira/contracts/catalog";
import { capitalFromFreRows } from "./fre.js";

const security = findSecurity("BBDC3");
const common = { CNPJ_Companhia: security.cnpj!, ID_Documento: "161783", Versao: "9" };
function referenceRows() {
  return {
    documents: [
      {
        CNPJ_CIA: security.cnpj!,
        CD_CVM: "906",
        ID_DOC: "161783",
        VERSAO: "9",
        DT_REFER: "2026-12-31",
        DT_RECEB: "2026-10-21",
      },
    ],
    capital: [
      {
        ...common,
        Tipo_Capital: "Capital Integralizado",
        Quantidade_Total_Acoes: "11196864781",
        Quantidade_Acoes_Ordinarias: "5606747177",
        Quantidade_Acoes_Preferenciais: "5590117604",
      },
    ],
    positions: [
      {
        ...common,
        Acionista: "Ações Tesouraria",
        ID_Acionista_Relacionado: "",
        Quantidade_Total_Acoes_Circulacao: "21300000",
        Quantidade_Acao_Ordinaria_Circulacao: "10650000",
        Quantidade_Acao_Preferencial_Circulacao: "10650000",
      },
    ],
  };
}

it("usa capital e tesouraria do mesmo FRE divulgado sem usar free float ou tesouraria de acionista", () => {
  const rows = referenceRows();
  rows.positions.push({
    ...rows.positions[0],
    ID_Acionista_Relacionado: "123",
    Quantidade_Total_Acoes_Circulacao: "1000000",
  });
  const capital = capitalFromFreRows(
    rows,
    security,
    "https://example.com/fre.zip",
    "2026-11-03T12:00:00.000Z",
  );
  expect(capital?.issued?.value).toBe("11196864781");
  expect(capital?.treasury?.value).toBe("21300000");
  expect(capital?.issued?.period).toBe("2026-10-21");
  expect(capital?.issued?.criterion).toContain("publicação");
});

it("não usa documento ainda não recebido ou composição sem tesouraria", () => {
  const rows = referenceRows();
  expect(
    capitalFromFreRows(rows, security, "https://example.com/fre.zip", "2026-10-01T12:00:00.000Z"),
  ).toBeNull();
  rows.positions = [];
  expect(
    capitalFromFreRows(rows, security, "https://example.com/fre.zip", "2026-11-03T12:00:00.000Z"),
  ).toBeNull();
});

it("rejeita soma incompatível, documentos misturados e tesouraria duplicada", () => {
  const rows = referenceRows();
  rows.capital[0].Quantidade_Total_Acoes = "1";
  expect(
    capitalFromFreRows(rows, security, "https://example.com/fre.zip", "2026-11-03T12:00:00.000Z"),
  ).toBeNull();
  const mixed = referenceRows();
  mixed.positions[0].ID_Documento = "other";
  expect(
    capitalFromFreRows(mixed, security, "https://example.com/fre.zip", "2026-11-03T12:00:00.000Z"),
  ).toBeNull();
  const duplicate = referenceRows();
  duplicate.positions.push(duplicate.positions[0]);
  expect(
    capitalFromFreRows(
      duplicate,
      security,
      "https://example.com/fre.zip",
      "2026-11-03T12:00:00.000Z",
    ),
  ).toBeNull();
});

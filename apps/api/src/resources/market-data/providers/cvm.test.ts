import { describe, it, expect } from "vitest";
import { findSecurity } from "@carteira/contracts/catalog";
import { capitalFromCvmRow, profitFromCvmRow, type CvmRow } from "./cvm.js";

const security = findSecurity("BBDC3");
const row: CvmRow = {
  CD_CVM: "000906",
  CNPJ_CIA: security.cnpj,
  CD_CONTA: "3.11",
  GRUPO_DFP: "DF Consolidado - Demonstração do Resultado",
  DS_CONTA: "Lucro/Prejuízo Consolidado do Período",
  DT_REFER: "2025-12-31",
  DT_INI_EXERC: "2025-01-01",
  DT_FIM_EXERC: "2025-12-31",
  MOEDA: "REAL",
  ESCALA_MOEDA: "MIL",
  VL_CONTA: "23924636.0000000000",
  VERSAO: "1",
  ORDEM_EXERC: "ÚLTIMO",
};
const invalidRows: CvmRow[] = [
  { CD_CONTA: "3.11.01" },
  { CD_CVM: "9512" },
  { CNPJ_CIA: "outro" },
  { GRUPO_DFP: "DF Individual" },
  { DT_INI_EXERC: "2025-07-01" },
  { DT_FIM_EXERC: "2026-12-31" },
  { VL_CONTA: "" },
  { DS_CONTA: "Receita" },
];

describe("Normalização da CVM", () => {
  it("reconhece a conta consolidada 3.09 do Itaú sem usar contas da controladora", () => {
    const itau = findSecurity("ITUB4");
    const candidate = profitFromCvmRow(
      {
        ...row,
        CD_CVM: String(itau.cvmCode),
        CNPJ_CIA: itau.cnpj,
        CD_CONTA: "3.09",
        VL_CONTA: "45849000",
      },
      itau,
      2025,
      "2026-11-01T12:00:00.000Z",
      "2026-03-01",
    );
    expect(candidate?.observation.value).toBe("45849000000");
  });
  it("não converte quantidades de unidade não reconciliada em um denominador válido", () => {
    const vale = findSecurity("VALE3");
    expect(() =>
      capitalFromCvmRow(
        {
          ...row,
          CNPJ_CIA: vale.cnpj,
          QT_ACAO_TOTAL_CAP_INTEGR: "4539007",
          QT_ACAO_TOTAL_TESOURO: "270228",
        },
        vale,
        2025,
        "2026-11-01T12:00:00.000Z",
      ),
    ).toThrow("unidade");
  });
  it("converte R$ mil e preserva o lucro consolidado total", () => {
    const candidate = profitFromCvmRow(
      row,
      security,
      2025,
      "2026-11-01T12:00:00.000Z",
      "2026-02-01",
    );
    expect(candidate?.observation.value).toBe("23924636000");
    expect(candidate?.observation.criterion).toContain("incluindo não controladores");
  });
  it.each(invalidRows)("rejeita empresa, conta, período ou dado incompatível %j", (changes) => {
    expect(
      profitFromCvmRow(
        { ...row, ...changes },
        security,
        2025,
        "2026-11-01T12:00:00.000Z",
        "2026-02-01",
      ),
    ).toBeNull();
  });
  it("não usa demonstração antes da divulgação", () => {
    expect(
      profitFromCvmRow(row, security, 2025, "2026-01-01T12:00:00.000Z", "2026-02-01"),
    ).toBeNull();
  });
  it("rejeita unidade não suportada em vez de presumir reais", () => {
    expect(() =>
      profitFromCvmRow(
        { ...row, MOEDA: "DOLAR" },
        security,
        2025,
        "2026-11-01T12:00:00.000Z",
        "2026-02-01",
      ),
    ).toThrow();
  });
  it("distingue ausência de tesouraria de zero publicado", () => {
    const capital = { ...row, QT_ACAO_TOTAL_CAP_INTEGR: "10592012028", QT_ACAO_TOTAL_TESOURO: "0" };
    expect(
      capitalFromCvmRow(capital, security, 2025, "2026-11-01T12:00:00.000Z")?.treasury?.value,
    ).toBe("0");
    expect(
      capitalFromCvmRow(
        { ...capital, QT_ACAO_TOTAL_TESOURO: "" },
        security,
        2025,
        "2026-11-01T12:00:00.000Z",
      )?.treasury,
    ).toBeNull();
  });
});

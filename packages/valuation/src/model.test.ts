import { describe, it, expect } from "vitest";
import { decimal } from "./decimal.js";
import { annualProfitChange, calculateValuation, type ValuationInput } from "./model.js";

export const referenceInput: ValuationInput = {
  baseProfit: "23924636000",
  payout: "0.65",
  roe: "0.1393",
  discountRate: "0.2",
  perpetualGrowth: "0.03",
  growthOverride: null,
  issuedShares: "10592012028",
  treasuryShares: "15000000",
  quote: "16.23",
  safetyMargin: "0.2",
};

function near(actual: string | null, expected: string, tolerance = "0.000001") {
  expect(actual).not.toBeNull();
  expect(decimal(actual!).minus(expected).abs().lt(tolerance)).toBe(true);
}

describe("Modelo aprovado de lucros descontados", () => {
  it("recalcula anos seguintes, valores presentes e terminal a partir de ajustes por ano", () => {
    const result = calculateValuation(referenceInput, [
      { profit: "1000", growth: null },
      { profit: null, growth: "0.1" },
      { profit: "2000", growth: null },
    ]);
    expect(result.projections.map((item) => item.profit)).toEqual(["1000", "1100", "2000"]);
    expect(result.projections[1].growth).toBe("0.1");
    near(result.terminalValue, decimal(2000).times("1.03").div("0.17").toFixed());
  });
  it("permite projeções manuais sem inferir payout ou ROE", () => {
    const result = calculateValuation({ ...referenceInput, payout: null, roe: null }, [
      { profit: "1000", growth: null },
      { profit: null, growth: "0.1" },
      { profit: "2000", growth: null },
    ]);
    expect(result.status).toBe("valid");
    expect(result.calculatedGrowth).toBeNull();
  });
  it("trata campo vazio como ausência, sem converter para zero ou lançar exceção", () => {
    const result = calculateValuation({ ...referenceInput, payout: "" });
    expect(result.status).toBe("incomplete");
    expect(result.pricePerShare).toBeNull();
  });
  it("reproduz o cenário documentado com três anos, terminal a 20% e tesouraria excluída", () => {
    const result = calculateValuation(referenceInput);
    expect(result.status).toBe("valid");
    expect(result.calculatedGrowth).toBe("0.048755");
    expect(result.appliedGrowth).toBe("0.0488");
    expect(result.projections).toHaveLength(3);
    expect(result.projections.map((item) => item.profit)).toEqual([
      "25092158236.8",
      "26316655558.75584",
      "27600908350.023124992",
    ]);
    expect(result.shares).toBe("10577012028");
    near(result.terminalValue, "167229032944.2577573044705882352941176471");
    near(result.terminalPresentValue, "96776060731.63064658823529411764705882355");
    near(result.companyValue, "151934395732.51151", "0.00001");
    near(result.pricePerShare, "14.3645857006", "0.0000000001");
    near(result.indicator, "-0.129862032799", "0.000000000001");
    near(result.ceilingPrice, "11.4916685605", "0.0000000001");
  });

  it("usa a taxa escolhida no terminal, inclusive após edição", () => {
    const result = calculateValuation({ ...referenceInput, discountRate: "0.18" });
    near(
      result.terminalPresentValue,
      decimal(result.terminalValue!).div(decimal("1.18").pow(3)).toFixed(),
    );
    expect(result.pricePerShare).not.toBe(calculateValuation(referenceInput).pricePerShare);
  });

  it("divide o indicador pelo valor estimado e mantém margem separada", () => {
    const result = calculateValuation(referenceInput);
    near(
      result.indicator,
      decimal(result.pricePerShare!).minus("16.23").div(result.pricePerShare!).toFixed(),
    );
    const alternative = calculateValuation({ ...referenceInput, safetyMargin: "0.5" });
    expect(alternative.pricePerShare).toBe(result.pricePerShare);
    expect(alternative.indicator).toBe(result.indicator);
    near(alternative.ceilingPrice, decimal(result.pricePerShare!).times("0.5").toFixed());
  });

  it("arredonda metades negativas para longe de zero, como ROUND da planilha", () => {
    expect(
      calculateValuation({ ...referenceInput, growthOverride: "-0.04875" }).appliedGrowth,
    ).toBe("-0.0488");
    expect(calculateValuation({ ...referenceInput, growthOverride: "0.04875" }).appliedGrowth).toBe(
      "0.0488",
    );
  });

  it("permite payout superior a 100% e crescimento negativo sem inventar zero", () => {
    const result = calculateValuation({ ...referenceInput, payout: "1.6181", roe: "0.0706" });
    expect(result.status).toBe("valid");
    expect(decimal(result.appliedGrowth!).lt(0)).toBe(true);
    expect(result.warnings.some((message) => message.includes("100%"))).toBe(true);
  });

  it.each([
    "baseProfit",
    "payout",
    "roe",
    "discountRate",
    "perpetualGrowth",
    "issuedShares",
    "treasuryShares",
  ] as const)("não calcula com %s ausente", (field) => {
    const result = calculateValuation({ ...referenceInput, [field]: null });
    expect(result.status).toBe("incomplete");
    expect(result.pricePerShare).toBeNull();
  });

  it.each([
    { discountRate: "0.03" },
    { discountRate: "0.01" },
    { discountRate: "-1" },
    { perpetualGrowth: "-1" },
    { issuedShares: "0" },
    { treasuryShares: "10592012028" },
    { treasuryShares: "-1" },
    { issuedShares: "2.5" },
    { safetyMargin: "-0.01" },
    { safetyMargin: "1.01" },
    { quote: "0" },
    { growthOverride: "-1" },
    { roe: "NaN" },
    { discountRate: "Infinity" },
  ])("rejeita entrada inválida %j", (changes) => {
    const result = calculateValuation({ ...referenceInput, ...changes });
    expect(result.status).toBe("invalid");
    expect(result.pricePerShare).toBeNull();
  });

  it("sem margem não presume zero e mantém apenas valor estimado", () => {
    const result = calculateValuation({ ...referenceInput, safetyMargin: null });
    expect(result.status).toBe("valid");
    expect(result.pricePerShare).not.toBeNull();
    expect(result.ceilingPrice).toBeNull();
  });

  it("sem cotação não produz indicador e não infere preço por market cap", () => {
    const result = calculateValuation({ ...referenceInput, quote: null });
    expect(result.status).toBe("valid");
    expect(result.indicator).toBeNull();
  });

  it.each(["-100", "0"])("trata lucro %s como cenário sem preço utilizável", (baseProfit) => {
    const result = calculateValuation({ ...referenceInput, baseProfit });
    expect(result.status).toBe("non-economic");
    expect(result.projections).toHaveLength(3);
    expect(result.pricePerShare).toBeNull();
    expect(result.ceilingPrice).toBeNull();
  });

  it("omite variações sem ano consecutivo ou base positiva", () => {
    expect(annualProfitChange("10", null, true)).toBeNull();
    expect(annualProfitChange("10", "0", true)).toBeNull();
    expect(annualProfitChange("10", "-10", true)).toBeNull();
    expect(annualProfitChange("10", "5", false)).toBeNull();
    expect(annualProfitChange("10", "5", true)).toBe("1");
  });
});

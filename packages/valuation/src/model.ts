import { decimal } from "./decimal.js";
import type {
  ProjectionAdjustment,
  ValuationInput,
  ValuationResult,
} from "@carteira/contracts/valuation";
export type { ValuationInput, ValuationResult } from "@carteira/contracts/valuation";

export const MODEL_VERSION = "discounted-earnings-3y-v2";

const inputLabels: Record<keyof ValuationInput, string> = {
  baseProfit: "Lucro-base",
  payout: "Payout anual",
  roe: "ROE anual",
  discountRate: "Taxa de desconto",
  perpetualGrowth: "Crescimento perpétuo",
  issuedShares: "Ações emitidas",
  treasuryShares: "Ações em tesouraria",
  growthOverride: "Crescimento manual",
  quote: "Cotação",
  safetyMargin: "Margem de segurança",
};

export function calculateValuation(
  input: ValuationInput,
  adjustments: ProjectionAdjustment[] = [],
): ValuationResult {
  input = { ...input };
  for (const field of Object.keys(input) as (keyof ValuationInput)[]) {
    if (input[field]?.trim() === "") input[field] = null;
  }
  const result: ValuationResult = {
    status: "incomplete",
    errors: [],
    warnings: [],
    calculatedGrowth: null,
    appliedGrowth: null,
    shares: null,
    projections: [],
    terminalValue: null,
    terminalPresentValue: null,
    companyValue: null,
    pricePerShare: null,
    indicator: null,
    ceilingPrice: null,
  };
  const required: (keyof ValuationInput)[] = [
    "baseProfit",
    "discountRate",
    "perpetualGrowth",
    "issuedShares",
    "treasuryShares",
  ];
  if (
    input.growthOverride == null &&
    (adjustments.length !== 3 ||
      adjustments.some((item) => item.profit == null && item.growth == null))
  )
    required.push("payout", "roe");
  for (const key of required)
    if (input[key] == null || input[key] === "")
      result.errors.push(`${inputLabels[key]}: informe o valor.`);
  for (const [key, value] of Object.entries(input)) {
    if (value == null || value === "") continue;
    try {
      decimal(value);
    } catch {
      result.errors.push(`${inputLabels[key as keyof ValuationInput]}: número inválido.`);
      result.status = "invalid";
    }
  }
  if (result.status !== "invalid") {
    if (input.payout != null && input.roe != null) {
      const growth = decimal(1).minus(input.payout).times(input.roe);
      result.calculatedGrowth = growth.toFixed();
      result.appliedGrowth = (input.growthOverride == null ? growth : decimal(input.growthOverride))
        .toDecimalPlaces(4)
        .toFixed();
    }
    if (input.issuedShares != null && input.treasuryShares != null) {
      const shares = decimal(input.issuedShares).minus(input.treasuryShares);
      if (shares.gt(0) && shares.isInteger() && decimal(input.treasuryShares).gte(0))
        result.shares = shares.toFixed();
    }
  }
  if (result.errors.length) return result;
  const profit = decimal(input.baseProfit!);
  const payout = input.payout == null ? null : decimal(input.payout);
  const roe = input.roe == null ? null : decimal(input.roe);
  const rate = decimal(input.discountRate!);
  const perpetual = decimal(input.perpetualGrowth!);
  const issued = decimal(input.issuedShares!);
  const treasury = decimal(input.treasuryShares!);
  if (rate.lte(-1)) result.errors.push("A taxa de desconto deve ser maior que -100%.");
  if (perpetual.lte(-1)) result.errors.push("O crescimento perpétuo deve ser maior que -100%.");
  if (rate.lte(perpetual))
    result.errors.push("A taxa de desconto deve superar o crescimento perpétuo.");
  if (
    issued.lte(0) ||
    treasury.lt(0) ||
    !issued.isInteger() ||
    !treasury.isInteger() ||
    issued.lte(treasury)
  )
    result.errors.push(
      "Informe ações inteiras e positivas, com tesouraria menor que o total emitido.",
    );
  if (input.quote != null && decimal(input.quote).lte(0))
    result.errors.push("A cotação deve ser positiva.");
  if (
    input.safetyMargin != null &&
    (decimal(input.safetyMargin).lt(0) || decimal(input.safetyMargin).gt(1))
  )
    result.errors.push("A margem deve estar entre 0% e 100%.");
  const calculatedGrowth = payout && roe ? decimal(1).minus(payout).times(roe) : null;
  const growth =
    (input.growthOverride == null
      ? calculatedGrowth
      : decimal(input.growthOverride)
    )?.toDecimalPlaces(4) ?? null;
  result.calculatedGrowth = calculatedGrowth?.toFixed() ?? null;
  result.appliedGrowth = growth?.toFixed() ?? null;
  if (growth?.lte(-1)) result.errors.push("O crescimento aplicado deve ser maior que -100%.");
  for (const item of adjustments) {
    try {
      if (item.profit != null) decimal(item.profit);
      if (item.growth != null && decimal(item.growth).toDecimalPlaces(4).lte(-1))
        result.errors.push("O crescimento projetado deve ser maior que -100%.");
    } catch {
      result.errors.push("Projeção manual inválida.");
    }
  }
  if (result.errors.length) return { ...result, status: "invalid" };
  if (payout?.gt(1))
    result.warnings.push("Payout acima de 100%: retenção negativa no crescimento calculado.");
  if (growth?.lt(0)) result.warnings.push("Crescimento negativo aplicado aos três anos.");
  if (input.growthOverride != null)
    result.warnings.push("Crescimento substituído por premissa manual.");
  result.shares = issued.minus(treasury).toFixed();
  let prior = profit;
  result.projections = [1, 2, 3].map((offset) => {
    const adjustment = adjustments[offset - 1];
    const rowGrowth =
      adjustment?.growth == null ? growth : decimal(adjustment.growth).toDecimalPlaces(4);
    const projected =
      adjustment?.profit == null
        ? prior.times(decimal(1).plus(rowGrowth!))
        : decimal(adjustment.profit);
    const effectiveGrowth =
      adjustment?.profit != null && prior.gt(0) ? projected.div(prior).minus(1) : rowGrowth;
    prior = projected;
    return {
      offset,
      profit: projected.toFixed(),
      presentValue: projected.div(decimal(1).plus(rate).pow(offset)).toFixed(),
      growth: effectiveGrowth?.toFixed() ?? null,
    };
  });
  const terminal = decimal(result.projections[2].profit)
    .times(decimal(1).plus(perpetual))
    .div(rate.minus(perpetual));
  const terminalPresent = terminal.div(decimal(1).plus(rate).pow(3));
  const value = result.projections.reduce(
    (total, item) => total.plus(item.presentValue),
    terminalPresent,
  );
  result.terminalValue = terminal.toFixed();
  result.terminalPresentValue = terminalPresent.toFixed();
  result.companyValue = value.toFixed();
  if (value.lte(0))
    return {
      ...result,
      status: "non-economic",
      warnings: [
        ...result.warnings,
        "Valor estimado não positivo. As projeções são diagnósticas; não há preço utilizável neste cenário.",
      ],
    };
  const price = value.div(result.shares);
  result.status = "valid";
  result.pricePerShare = price.toFixed();
  result.indicator = input.quote == null ? null : price.minus(input.quote).div(price).toFixed();
  result.ceilingPrice =
    input.safetyMargin == null ? null : price.times(decimal(1).minus(input.safetyMargin)).toFixed();
  if (input.quote == null) result.warnings.push("Cotação ausente: indicador indisponível.");
  if (input.safetyMargin == null)
    result.warnings.push("Escolha uma margem para calcular o preço teto e salvar.");
  return result;
}

export function annualProfitChange(current: string, previous: string | null, consecutive: boolean) {
  if (previous == null || !consecutive || decimal(previous).lte(0)) return null;
  return decimal(current).div(previous).minus(1).toFixed();
}

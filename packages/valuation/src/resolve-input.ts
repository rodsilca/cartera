import type { AnalysisSnapshot } from "@carteira/contracts/analyses";
import type { AdjustableField, Observation } from "@carteira/contracts/market-data";
import type { ValuationInput } from "./model.js";
import { decimal } from "./decimal.js";

export function netCapital(capital: AnalysisSnapshot["market"]["capital"]): Observation | null {
  if (capital.net) return capital.net;
  const { issued, treasury } = capital;
  if (
    !issued ||
    !treasury ||
    issued.period !== treasury.period ||
    issued.unit !== "shares" ||
    treasury.unit !== "shares"
  )
    return null;
  const total = decimal(issued.value);
  const held = decimal(treasury.value);
  if (!total.isInteger() || !held.isInteger() || held.lt(0) || total.lte(held)) return null;
  return {
    ...issued,
    value: total.minus(held).toFixed(),
    source: `${issued.source} · excluindo tesouraria`,
    criterion: `${issued.criterion} Menos ${treasury.value} ações em tesouraria da mesma data; fonte: ${treasury.url}.`,
  };
}

export function officialObservation(
  snapshot: AnalysisSnapshot,
  field: AdjustableField,
): Observation | null {
  const { market, baseYear } = snapshot;
  if (field === "net") return netCapital(market.capital);
  if (field === "profit")
    return market.profits.find((item) => item.year === baseYear)?.profit ?? null;
  if (field === "payout" || field === "roe")
    return market.indicators.find((item) => item.year === baseYear)?.[field] ?? null;
  if (field === "issued" || field === "treasury") return market.capital[field];
  return market.quote;
}

export function effectiveObservation(snapshot: AnalysisSnapshot, field: AdjustableField) {
  if (field === "profit" && snapshot.historyAdjustments?.[String(snapshot.baseYear)])
    return snapshot.historyAdjustments[String(snapshot.baseYear)];
  const adjustment = snapshot.adjustments[field];
  if (
    adjustment &&
    (["profit", "payout", "roe"].includes(field)
      ? adjustment.period === String(snapshot.baseYear)
      : true)
  )
    return adjustment;
  return officialObservation(snapshot, field);
}

export function resolveValuationInput(snapshot: AnalysisSnapshot): ValuationInput {
  return {
    baseProfit: effectiveObservation(snapshot, "profit")?.value ?? null,
    payout: effectiveObservation(snapshot, "payout")?.value ?? null,
    roe: effectiveObservation(snapshot, "roe")?.value ?? null,
    issuedShares:
      effectiveObservation(snapshot, snapshot.shareBasis === "net" ? "net" : "issued")?.value ??
      null,
    treasuryShares:
      snapshot.shareBasis === "net"
        ? "0"
        : (effectiveObservation(snapshot, "treasury")?.value ?? null),
    quote: effectiveObservation(snapshot, "quote")?.value ?? null,
    ...snapshot.assumptions,
  };
}

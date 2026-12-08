import type { AnalysisSnapshot } from "@carteira/contracts/analyses";
import { decimal } from "./decimal.js";
import { calculateValuation, MODEL_VERSION } from "./model.js";
import { resolveValuationInput } from "./resolve-input.js";

export const SPREADSHEET_MODEL_VERSION = "spreadsheet-3y-v1";
export const NET_SHARES_MODEL_VERSION = "spreadsheet-3y-net-v2";

export function calculateSnapshot(snapshot: AnalysisSnapshot) {
  const input = resolveValuationInput(snapshot);
  if (snapshot.calculationMode !== "spreadsheet")
    return calculateValuation(input, snapshot.projections);
  const result = calculateValuation({ ...input, treasuryShares: "0" }, snapshot.projections);
  result.warnings = result.warnings.filter((message) => !message.includes("Escolha uma margem"));
  if (!result.terminalValue || !result.shares || !result.projections.length) return result;
  const terminalPresent = decimal(result.terminalValue).div(decimal("1.1").pow(3));
  const company = result.projections.reduce(
    (total, item) => total.plus(item.presentValue),
    terminalPresent,
  );
  result.terminalPresentValue = terminalPresent.toFixed();
  result.companyValue = company.toFixed();
  if (company.lte(0))
    return {
      ...result,
      status: "non-economic" as const,
      pricePerShare: null,
      indicator: null,
      ceilingPrice: null,
    };
  const price = company.div(result.shares);
  return {
    ...result,
    status: "valid" as const,
    pricePerShare: price.toFixed(),
    indicator: input.quote == null ? null : price.minus(input.quote).div(price).toFixed(),
    ceilingPrice: null,
  };
}

export function snapshotModelVersion(snapshot: AnalysisSnapshot) {
  if (snapshot.calculationMode === "spreadsheet" && snapshot.shareBasis === "net")
    return NET_SHARES_MODEL_VERSION;
  return snapshot.calculationMode === "spreadsheet" ? SPREADSHEET_MODEL_VERSION : MODEL_VERSION;
}

export function canSaveSnapshot(snapshot: AnalysisSnapshot) {
  return (
    calculateSnapshot(snapshot).status === "valid" &&
    (snapshot.calculationMode === "spreadsheet" || snapshot.assumptions.safetyMargin != null)
  );
}

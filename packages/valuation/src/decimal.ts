import { Decimal } from "decimal.js";

export const FinancialDecimal = Decimal.clone({ precision: 40, rounding: Decimal.ROUND_HALF_UP });

export function decimal(value: string | number) {
  const result = new FinancialDecimal(value);
  if (!result.isFinite()) throw new Error("Informe um número finito.");
  return result;
}

export function normalizeDecimal(value: string) {
  const trimmed = value.trim();
  if (!trimmed) return null;
  const normalized = trimmed.includes(",")
    ? trimmed.replaceAll(".", "").replace(",", ".")
    : trimmed;
  try {
    return decimal(normalized).toFixed();
  } catch {
    return null;
  }
}

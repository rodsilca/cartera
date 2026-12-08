import { decimal } from "@carteira/valuation/decimal";

export function editableNumber(value: string) {
  return decimal(value).toFixed().replace(".", ",");
}

export function number(value: string | null | undefined, digits = 2) {
  if (value == null) return "—";
  const [integer, fraction] = decimal(value).toFixed(digits).split(".");
  const grouped = integer.replace(/\B(?=(\d{3})+(?!\d))/g, ".");
  return fraction ? `${grouped},${fraction}` : grouped;
}

export function money(value: string | null | undefined) {
  return value == null ? "—" : `R$ ${number(value)}`;
}

export function percent(value: string | null | undefined) {
  return value == null ? "—" : `${number(decimal(value).times(100).toFixed())}%`;
}

export function dateTime(value: string | null | undefined) {
  if (!value) return "Não disponível";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat("pt-BR", {
    dateStyle: "short",
    timeStyle: "short",
    timeZone: "America/Manaus",
  }).format(date);
}

export { isStaleQuote } from "@carteira/contracts/freshness";

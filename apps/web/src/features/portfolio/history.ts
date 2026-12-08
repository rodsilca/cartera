import { decimal } from "@carteira/valuation/decimal";
import type { AssetType, PortfolioHistory } from "@carteira/contracts/portfolio";

export function today() {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "America/Manaus" }).format(new Date());
}
export function periodStart(period: string, end = today()) {
  if (period === "all") return "0000-01-01";
  const date = new Date(`${end.slice(0, 7)}-01T12:00:00Z`);
  date.setUTCMonth(date.getUTCMonth() - Number(period) + 1);
  return date.toISOString().slice(0, 10);
}
export function entryTotal(entry: PortfolioHistory["entries"][number]) {
  return decimal(entry.quantity)
    .times(entry.price)
    .plus(decimal(entry.costs).times(entry.side === "buy" ? 1 : -1))
    .toFixed();
}
export function flowSeries(
  history: PortfolioHistory,
  period: string,
  type: string,
  grouping: string,
) {
  const start = periodStart(period);
  const entries = history.entries.filter(
    (entry) =>
      entry.date >= start &&
      (type === "all" ||
        history.assets.find((asset) => asset.ticker === entry.ticker)?.assetType === type),
  );
  const buckets = new Map<string, { date: string; first: string; second: string }>();
  for (const entry of entries) {
    const date = entry.date.slice(0, grouping === "year" ? 4 : 7);
    const bucket = buckets.get(date) ?? { date, first: "0", second: "0" };
    const field = entry.side === "buy" ? "first" : "second";
    bucket[field] = decimal(bucket[field]).plus(entryTotal(entry)).toFixed();
    buckets.set(date, bucket);
  }
  return [...buckets.values()].sort((a, b) => a.date.localeCompare(b.date));
}
export function evolutionSeries(history: PortfolioHistory, period: string, type: string) {
  const start = periodStart(period);
  const buckets = new Map<
    string,
    { date: string; first: string; second: string | null; observed: string; stale: number }
  >();
  for (const observation of history.observations) {
    if (observation.date < start) continue;
    const value =
      type === "all"
        ? observation.portfolio
        : observation.portfolio.sections.find(
            (section) => section.assetType === (type as AssetType),
          );
    if (value)
      buckets.set(observation.date.slice(0, 7), {
        date: observation.date.slice(0, 7),
        first: value.invested,
        second: value.difference,
        observed: observation.date,
        stale: value.stale,
      });
  }
  const values = [...buckets.values()];
  if (!values.length) return values;
  const result: typeof values = [];
  const cursor = new Date(`${values[0].date}-01T12:00:00Z`);
  while (cursor.toISOString().slice(0, 7) <= today().slice(0, 7)) {
    const date = cursor.toISOString().slice(0, 7);
    result.push(buckets.get(date) ?? { date, first: "0", second: null, observed: "", stale: 0 });
    cursor.setUTCMonth(cursor.getUTCMonth() + 1);
  }
  return result;
}

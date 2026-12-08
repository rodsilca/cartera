export function isStaleQuote(period: string, now = Date.now()) {
  return !Number.isFinite(Date.parse(period)) || now - Date.parse(period) > 60 * 60 * 1000;
}

import "dotenv/config";
import { loadMarketData } from "../src/resources/market-data/market-data.service.js";
import { pool } from "../src/db/client.js";

try {
  const ticker = (process.argv[2] ?? "BBDC3").toUpperCase();
  const result = await loadMarketData(ticker, { force: process.argv.includes("--force") });
  console.log(
    JSON.stringify(
      {
        security: result.security,
        profits: result.profits.map((item) => ({
          year: item.year,
          value: item.profit.value,
          version: item.profit.version,
          revised: item.profit.revised,
        })),
        capital: result.capital,
        quote: result.quote,
        issues: result.issues,
      },
      null,
      2,
    ),
  );
  if (!result.profits.length) process.exitCode = 1;
} finally {
  await pool.end();
}

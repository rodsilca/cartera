import "dotenv/config";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { readdir, stat, mkdir, writeFile } from "node:fs/promises";
import { performance } from "node:perf_hooks";
import { Pool } from "pg";
import { migrate } from "drizzle-orm/node-postgres/migrator";
import { referenceSnapshot } from "../../../tests/fixtures/reference-snapshot.js";

const originalUrl = process.env.DATABASE_URL!;
const admin = new Pool({ connectionString: originalUrl, max: 1 });
const databaseName = `carteira_market_${randomUUID().replaceAll("-", "")}`;
if (!/^carteira_market_[a-f0-9]{32}$/.test(databaseName))
  throw new Error("Banco de teste inválido.");
const testUrl = new URL(originalUrl);
testUrl.pathname = `/${databaseName}`;
let testPool: Pool | undefined;
let peakBytes = 0;
let peakMemory = process.memoryUsage().rss;
async function temporaryBytes() {
  let total = 0;
  for (const entry of await readdir(".cache/cvm-tmp", { recursive: true }).catch(() => [])) {
    const info = await stat(`.cache/cvm-tmp/${entry}`).catch(() => null);
    if (info?.isFile()) total += info.size;
  }
  return total;
}
const timer = setInterval(() => {
  peakMemory = Math.max(peakMemory, process.memoryUsage().rss);
  void temporaryBytes().then((bytes) => {
    peakBytes = Math.max(peakBytes, bytes);
  });
}, 100);
try {
  await admin.query(`CREATE DATABASE "${databaseName}"`);
  process.env.DATABASE_URL = testUrl.toString();
  process.env.CVM_FIRST_YEAR = "2025";
  const { database, pool } = await import("../src/db/client.js");
  testPool = pool;
  await migrate(database, { migrationsFolder: "apps/api/drizzle" });
  const before = Number(
    (await pool.query("SELECT pg_database_size(current_database()) AS size")).rows[0].size,
  );
  const { loadMarketData } = await import("../src/resources/market-data/market-data.service.js");
  const { persistMarketData, getMarketWorkspace } =
    await import("../src/resources/market-data/market-data.repository.js");
  const { saveAnalysis, findAnalysis } =
    await import("../src/resources/analyses/analyses.service.js");
  const results = [];
  for (const ticker of ["BBDC3", "PETR4", "WEGE3"]) {
    const started = performance.now();
    const local = await loadMarketData(ticker, { background: true });
    assert.equal(local.refreshStatus, "running");
    const market = await loadMarketData(ticker);
    const annual = market.profits.find((item) => item.year === 2025);
    assert.ok(annual, `Lucro 2025 ausente: ${ticker}`);
    assert.equal(
      annual.profit.value,
      ticker === "BBDC3" ? "23924636000" : ticker === "PETR4" ? "110605000000" : "6775958000",
    );
    assert.ok(market.capital.net, `Capital líquido ausente: ${ticker}`);
    assert.ok(market.indicators.find((item) => item.year === 2025)?.roe);
    assert.equal(await temporaryBytes(), 0);
    const cached = await loadMarketData(ticker, { background: true });
    assert.notEqual(cached.refreshStatus, "running");
    results.push({
      ticker,
      elapsedSeconds: Math.round((performance.now() - started) / 100) / 10,
      profit2025: annual.profit.value,
      capital: market.capital,
      indicators: market.indicators,
      quote: market.quote,
      issues: market.issues,
    });
  }
  const linked = await pool.query("SELECT cvm_code FROM securities WHERE ticker = 'WEGE3'");
  assert.equal(linked.rows[0].cvm_code, 5410);
  const old = referenceSnapshot();
  old.calculationMode = "spreadsheet";
  old.assumptions = {
    discountRate: "0.2",
    perpetualGrowth: "0.03",
    growthOverride: "0.0488",
    safetyMargin: null,
  };
  await persistMarketData(old.market.security, old.market);
  const original = await saveAnalysis("Teste isolado · modelo antigo", old);
  const next = structuredClone(old);
  next.shareBasis = "net";
  const created = await saveAnalysis("Teste isolado · ações líquidas", next);
  assert.equal(original.result.shares, "10592012028");
  assert.equal(created.result.shares, "10577012028");
  assert.deepEqual((await findAnalysis(original.id))?.snapshot, old);
  assert.deepEqual((await findAnalysis(created.id))?.snapshot, next);
  const working = (await getMarketWorkspace("BBDC3"))!;
  working.profits[0].profit.value = "1";
  await persistMarketData(working.security, working);
  assert.deepEqual((await findAnalysis(original.id))?.result, original.result);
  assert.deepEqual((await findAnalysis(created.id))?.result, created.result);
  const after = Number(
    (await pool.query("SELECT pg_database_size(current_database()) AS size")).rows[0].size,
  );
  const report = {
    date: "2026-11-03",
    testWindow: "2025–2026",
    results,
    peakTemporaryBytes: peakBytes,
    remainingTemporaryBytes: await temporaryBytes(),
    peakProcessRssBytes: peakMemory,
    databaseBeforeBytes: before,
    databaseAfterBytes: after,
    snapshotsVerified: 2,
    productionDatabaseModified: false,
  };
  await mkdir("test-results", { recursive: true });
  await writeFile("test-results/market-data-live.json", JSON.stringify(report, null, 2));
  console.log(JSON.stringify(report, null, 2));
} finally {
  clearInterval(timer);
  await testPool?.end();
  await admin.query(`DROP DATABASE IF EXISTS "${databaseName}" WITH (FORCE)`);
  await admin.end();
}

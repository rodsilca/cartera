import "dotenv/config";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { setTimeout } from "node:timers/promises";
import { Pool } from "pg";
import { mkdtemp, mkdir, readFile, writeFile, copyFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { migrate } from "drizzle-orm/node-postgres/migrator";
import type { Observation } from "@carteira/contracts/market-data";
import type { AnalysisSnapshot } from "@carteira/contracts/analyses";
import { emptyAssumptions } from "@carteira/contracts/analyses";
import { findSecurity } from "@carteira/contracts/catalog";
const originalDatabaseUrl = process.env.DATABASE_URL!;
let admin = new Pool({ connectionString: originalDatabaseUrl, max: 1 });
const databaseName = `carteira_validation_${randomUUID().replaceAll("-", "")}`;
if (!/^carteira_validation_[a-f0-9]{32}$/.test(databaseName))
  throw new Error("Nome de banco de teste inválido.");
const testUrl = new URL(process.env.DATABASE_URL!);
testUrl.pathname = `/${databaseName}`;
let testPool: Pool | undefined;
const migrationDirectory = await mkdtemp(join(tmpdir(), "carteira-migrations-"));
try {
  await admin.query(`CREATE DATABASE "${databaseName}"`);
  process.env.DATABASE_URL = testUrl.toString();
  const { database, pool } = await import("../src/db/client.js");
  testPool = pool;
  const { seedCatalog, persistMarketData } =
    await import("../src/resources/market-data/market-data.repository.js");
  const { saveAnalysis, findAnalysis, listAnalyses } =
    await import("../src/resources/analyses/analyses.service.js");
  const { upsertPosition, readPortfolio, removePosition, writeEntry, deleteEntry, readHistory } =
    await import("../src/resources/portfolio/portfolio.service.js");
  const { analyses, positions, portfolioAssets } = await import("../src/db/schema.js");
  const journal = JSON.parse(await readFile("apps/api/drizzle/meta/_journal.json", "utf8"));
  journal.entries = journal.entries.filter((entry: { idx: number }) => entry.idx < 2);
  await mkdir(join(migrationDirectory, "meta"));
  await writeFile(join(migrationDirectory, "meta/_journal.json"), JSON.stringify(journal));
  for (const entry of journal.entries)
    await copyFile(
      `apps/api/drizzle/${entry.tag}.sql`,
      join(migrationDirectory, `${entry.tag}.sql`),
    );
  await migrate(database, { migrationsFolder: migrationDirectory });
  await seedCatalog();
  const observation = (value: string, unit: Observation["unit"], period: string): Observation => ({
    value,
    unit,
    period,
    source: "Fixture isolada de teste",
    url: "https://example.com/test-fixture",
    fetchedAt: new Date().toISOString(),
    version: "test-v1",
    criterion: "Dado sintético usado somente no banco descartável de verificação.",
  });
  const snapshot: AnalysisSnapshot = {
    market: {
      security: findSecurity("BBDC3"),
      profits: [{ year: 2025, profit: observation("23924636000", "BRL", "2025") }],
      capital: {
        issued: observation("10592012028", "shares", "2025-12-31"),
        treasury: observation("15000000", "shares", "2025-12-31"),
      },
      indicators: [
        {
          year: 2025,
          payout: observation("0.65", "ratio", "2025"),
          roe: observation("0.1393", "ratio", "2025"),
        },
      ],
      quote: observation("16.23", "BRL", new Date().toISOString()),
      issues: [],
      updatedAt: new Date().toISOString(),
      coverage: { firstYear: 2025, lastYear: 2025 },
    },
    baseYear: 2025,
    adjustments: {},
    assumptions: {
      ...emptyAssumptions,
      discountRate: "0.2",
      perpetualGrowth: "0.03",
      safetyMargin: "0.2",
    },
  };
  await persistMarketData(snapshot.market.security, snapshot.market);
  const first = await saveAnalysis("Fixture · cenário A", snapshot);
  const second = await saveAnalysis("Fixture · cenário B", {
    ...snapshot,
    assumptions: { ...snapshot.assumptions, safetyMargin: "0.3" },
  });
  assert.notEqual(first.id, second.id);
  assert.equal((await listAnalyses()).length, 2);
  const reopened = await findAnalysis(first.id);
  assert.deepEqual(reopened?.snapshot, snapshot);
  assert.deepEqual(reopened?.result, first.result);
  const refreshed = structuredClone(snapshot.market);
  refreshed.profits[0].profit = {
    ...refreshed.profits[0].profit,
    value: "30000000000",
    version: "test-v2",
  };
  refreshed.quote = observation("20", "BRL", new Date().toISOString());
  await persistMarketData(refreshed.security, refreshed);
  await database
    .insert(positions)
    .values({ ticker: "BBDC3", quantity: "50", averagePrice: "12.5" });
  await migrate(database, { migrationsFolder: "apps/api/drizzle" });
  await migrate(database, { migrationsFolder: "apps/api/drizzle" });
  const upgraded = await readPortfolio();
  assert.equal(upgraded.rows[0].assetType, "stock");
  assert.equal(Number(upgraded.rows[0].quantity), 50);
  assert.equal(upgraded.invested, "625");
  assert.deepEqual((await findAnalysis(first.id))?.snapshot, snapshot);
  await upsertPosition({ ticker: "BBDC3", quantity: "100", averagePrice: "12.5" });
  const portfolio = await readPortfolio();
  assert.equal(portfolio.invested, "1250");
  assert.equal(portfolio.current, "2000");
  assert.equal(portfolio.difference, "750");
  assert.equal(
    typeof (await database.select().from(analyses))[0].snapshot.market.profits[0].profit.value,
    "string",
  );
  await removePosition("BBDC3");
  assert.equal((await readPortfolio()).rows.length, 0);
  await portfolioAssetsFixtures();
  async function portfolioAssetsFixtures() {
    await database.insert(portfolioAssets).values([
      {
        ticker: "HGLG11",
        assetType: "fii",
        name: "Fixture de FII",
        quote: observation("150", "BRL", new Date().toISOString()),
        checkedAt: new Date(),
      },
      {
        ticker: "BOVA11",
        assetType: "etf",
        name: "Fixture de ETF",
        quote: observation("100", "BRL", new Date().toISOString()),
        checkedAt: new Date(),
      },
      {
        ticker: "ipca-2035-05-15",
        assetType: "treasury",
        name: "Fixture de Tesouro",
        maturityDate: "2035-05-15",
        quote: observation("2400", "BRL", new Date().toISOString().slice(0, 10)),
        checkedAt: new Date(),
      },
    ]);
    await upsertPosition({
      ticker: "HGLG11",
      assetType: "fii",
      quantity: "2",
      averagePrice: "100",
    });
    await upsertPosition({ ticker: "BOVA11", assetType: "etf", quantity: "1", averagePrice: "90" });
    await upsertPosition({
      ticker: "ipca-2035-05-15",
      assetType: "treasury",
      quantity: "0.25",
      averagePrice: "2000",
    });
    await upsertPosition({
      assetType: "fixed_income",
      name: "CDB · Fixture manual",
      averagePrice: "1000",
      currentValue: "1100",
      balanceDate: "2025-11-03",
    });
    let mixed = await readPortfolio();
    assert.equal(mixed.current, "2100");
    assert.equal(mixed.invested, "1790");
    assert.equal(mixed.sections.filter((section) => section.rows.length > 0).length, 4);
    await assert.rejects(
      upsertPosition({ ticker: "HGLG11", assetType: "etf", quantity: "1", averagePrice: "10" }),
      /tipo de um ativo/,
    );
    const manual = mixed.rows.find((row) => row.assetType === "fixed_income")!;
    await upsertPosition({
      ticker: manual.ticker,
      assetType: "fixed_income",
      name: manual.name,
      averagePrice: "1000",
      currentValue: null,
    });
    mixed = await readPortfolio();
    assert.equal(mixed.current, null);
    assert.equal(mixed.missing, 1);
    assert.equal(mixed.knownCurrent, "1000");
    for (const position of mixed.rows) await removePosition(position.ticker);
  }
  await upsertPosition({
    ticker: "BBDC3",
    quantity: "10",
    averagePrice: "20",
    openingDate: "2026-01-01",
  });
  await writeEntry({
    ticker: "BBDC3",
    assetType: "stock",
    side: "buy",
    date: "2026-02-01",
    quantity: "10",
    price: "30",
    costs: "10",
  });
  await writeEntry({
    ticker: "BBDC3",
    assetType: "stock",
    side: "sell",
    date: "2026-02-02",
    quantity: "15",
    price: "40",
    costs: "5",
  });
  let ledgerPortfolio = await readPortfolio();
  assert.equal(ledgerPortfolio.rows[0].quantity, "5.00000000");
  assert.equal(Number(ledgerPortfolio.rows[0].averagePrice), 25.5);
  let ledgerHistory = await readHistory();
  const purchase = ledgerHistory.entries.find((entry) => entry.side === "buy")!;
  const sale = ledgerHistory.entries.find((entry) => entry.side === "sell")!;
  await assert.rejects(deleteEntry(purchase.id), /negativa/);
  await assert.rejects(writeEntry({ ...purchase, assetType: "stock", quantity: "1" }), /negativa/);
  assert.equal((await readHistory()).entries.length, 2);
  await writeEntry({ ...sale, assetType: "stock", quantity: "20" });
  assert.equal((await readPortfolio()).rows.length, 0);
  assert.equal((await readHistory()).entries.length, 2);
  await deleteEntry(sale.id);
  await deleteEntry(purchase.id);
  await removePosition("BBDC3");
  await upsertPosition({
    assetType: "fixed_income",
    name: "Fixture livro CDB",
    averagePrice: "1000",
    currentValue: "1100",
    balanceDate: "2026-01-01",
    openingDate: "2026-01-01",
  });
  const cdb = (await readPortfolio()).rows[0];
  await writeEntry({
    ticker: cdb.ticker,
    assetType: "fixed_income",
    side: "sell",
    date: "2026-02-01",
    quantity: "1",
    price: "550",
    referenceBalance: "1100",
  });
  ledgerPortfolio = await readPortfolio();
  assert.equal(Number(ledgerPortfolio.invested), 500);
  assert.equal(ledgerPortfolio.current, null);
  ledgerHistory = await readHistory();
  assert.equal(ledgerHistory.observations.length, 1);
  assert.ok(ledgerHistory.observations[0].capturedAt);
  assert.equal(ledgerHistory.observations[0].portfolio.rows[0].quote, null);
  await deleteEntry(ledgerHistory.entries[0].id);
  await removePosition(cdb.ticker);
  console.log(
    "Livro isolado: compras, custos, venda parcial/total, rollback de correções inválidas, resgate proporcional e observação diária verificados.",
  );
  const partial = structuredClone(snapshot);
  partial.market.security = {
    ticker: "MGLU3",
    companyName: "Fixture de cadastro parcial",
    shareClass: "ON",
    cvmCode: null,
    cnpj: null,
  };
  await persistMarketData(partial.market.security, partial.market);
  const partialAnalysis = await saveAnalysis("Fixture de identidade pendente", partial);
  const resolvedMarket = structuredClone(partial.market);
  resolvedMarket.security = {
    ...resolvedMarket.security,
    cvmCode: 22470,
    cnpj: "47.960.950/0001-21",
  };
  await persistMarketData(resolvedMarket.security, resolvedMarket);
  const duplicatedPartial = await saveAnalysis(
    "Fixture antiga após resolução da identidade",
    partial,
  );
  assert.deepEqual(duplicatedPartial.snapshot.market.security, partial.market.security);
  assert.deepEqual(
    (await findAnalysis(partialAnalysis.id))?.snapshot.market.security,
    partial.market.security,
  );
  console.log(
    "Banco isolado: migração de posições existentes e repetida, snapshots preservados, CRUD por categoria, frações do Tesouro, saldo manual pendente e totais verificados.",
  );
  if (process.argv.includes("--restart")) {
    await upsertPosition({ ticker: "BBDC3", quantity: "100", averagePrice: "12.5" });
    await testPool.end();
    testPool = undefined;
    await admin.end();
    await promisify(execFile)("docker", ["compose", "restart", "postgres"], { windowsHide: true });
    admin = new Pool({ connectionString: originalDatabaseUrl, max: 1 });
    const reopenedPool = new Pool({ connectionString: testUrl.toString(), max: 1 });
    try {
      let ready = false;
      for (let attempt = 0; attempt < 30; attempt++) {
        try {
          await reopenedPool.query("SELECT 1");
          ready = true;
          break;
        } catch {
          await setTimeout(500);
        }
      }
      assert.equal(ready, true);
      const persisted = await reopenedPool.query(
        "SELECT snapshot, result FROM analyses WHERE id = $1",
        [first.id],
      );
      assert.deepEqual(persisted.rows[0].snapshot, snapshot);
      assert.deepEqual(persisted.rows[0].result, first.result);
      const persistedPosition = await reopenedPool.query(
        "SELECT quantity::text AS quantity, average_price::text AS price FROM positions WHERE ticker = 'BBDC3'",
      );
      assert.equal(persistedPosition.rows[0].quantity, "100");
      assert.equal(Number(persistedPosition.rows[0].price), 12.5);
      console.log(
        "Reinício real do container PostgreSQL: snapshot, resultado e posição preservados.",
      );
    } finally {
      await reopenedPool.end();
    }
  }
} finally {
  await testPool?.end();
  await admin.query(`DROP DATABASE IF EXISTS "${databaseName}" WITH (FORCE)`);
  await admin.end();
  if (
    resolve(migrationDirectory).startsWith(resolve(tmpdir()) + "\\") &&
    migrationDirectory.includes("carteira-migrations-")
  )
    await rm(migrationDirectory, { recursive: true, force: true });
}

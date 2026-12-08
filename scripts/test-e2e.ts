import "dotenv/config";
import { randomUUID } from "node:crypto";
import { spawn } from "node:child_process";
import { Pool } from "pg";
import { migrate } from "drizzle-orm/node-postgres/migrator";
import { referenceSnapshot } from "../tests/fixtures/reference-snapshot.js";

const admin = new Pool({ connectionString: process.env.DATABASE_URL, max: 1 });
const databaseName = `carteira_e2e_${randomUUID().replaceAll("-", "")}`;
if (!/^carteira_e2e_[a-f0-9]{32}$/.test(databaseName))
  throw new Error("Nome de banco de teste inválido.");
const testUrl = new URL(process.env.DATABASE_URL!);
testUrl.pathname = `/${databaseName}`;
let testPool: Pool | undefined;

try {
  await admin.query(`CREATE DATABASE "${databaseName}"`);
  process.env.DATABASE_URL = testUrl.toString();
  const { database, pool } = await import("../apps/api/src/db/client.js");
  testPool = pool;
  const { seedCatalog, persistMarketData } =
    await import("../apps/api/src/resources/market-data/market-data.repository.js");
  await migrate(database, { migrationsFolder: "apps/api/drizzle" });
  await seedCatalog();
  const snapshot = referenceSnapshot();
  snapshot.market.checkedAt = new Date().toISOString();
  snapshot.market.quoteCheckedAt = new Date().toISOString();
  await persistMarketData(snapshot.market.security, snapshot.market);
  const { portfolioAssets } = await import("../apps/api/src/db/schema.js");
  await database.insert(portfolioAssets).values([
    {
      ticker: "HGLG11",
      assetType: "fii",
      name: "Fixture E2E · FII",
      quote: { ...snapshot.market.quote!, value: "150" },
      checkedAt: new Date(),
    },
    {
      ticker: "BOVA11",
      assetType: "etf",
      name: "Fixture E2E · ETF",
      quote: { ...snapshot.market.quote!, value: "100" },
      checkedAt: new Date(),
    },
    {
      ticker: "ipca-2035-05-15",
      assetType: "treasury",
      name: "Fixture E2E · Tesouro IPCA+ 2035",
      maturityDate: "2035-05-15",
      quote: {
        ...snapshot.market.quote!,
        value: "2400",
        period: new Date().toISOString().slice(0, 10),
      },
      checkedAt: new Date(),
    },
  ]);
  const exitCode = await new Promise<number>((resolve, reject) => {
    const child = spawn(
      process.execPath,
      ["node_modules/@playwright/test/cli.js", "test", ...process.argv.slice(2)],
      {
        stdio: "inherit",
        windowsHide: true,
        env: {
          ...process.env,
          DATABASE_URL: testUrl.toString(),
          NEXT_DIST_DIR: ".next-e2e",
          API_PORT: "3101",
          API_URL: "http://127.0.0.1:3101",
        },
      },
    );
    child.on("error", reject);
    child.on("exit", (code) => resolve(code ?? 1));
  });
  process.exitCode = exitCode;
} finally {
  await testPool?.end();
  await admin.query(`DROP DATABASE IF EXISTS "${databaseName}" WITH (FORCE)`);
  await admin.end();
}

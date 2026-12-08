import "dotenv/config";
import { migrate } from "drizzle-orm/node-postgres/migrator";
import { database, pool } from "../src/db/client.js";

try {
  await migrate(database, { migrationsFolder: "apps/api/drizzle" });
  console.log("Migrações aplicadas, sem apagar dados nem cadastrar tickers antecipadamente.");
} finally {
  await pool.end();
}

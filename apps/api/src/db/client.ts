import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import * as schema from "./schema.js";

const globalDatabase = globalThis as unknown as { carteiraPool?: Pool };

function createPool() {
  const pool = new Pool({
    connectionString: process.env.DATABASE_URL,
    max: 6,
    connectionTimeoutMillis: 5000,
    idleTimeoutMillis: 10000,
  });
  pool.on("error", (error) =>
    console.error(
      "Conexão PostgreSQL ociosa interrompida; a próxima consulta tentará reconectar.",
      (error as NodeJS.ErrnoException).code ?? "",
    ),
  );
  return pool;
}

export const pool = globalDatabase.carteiraPool ?? createPool();
if (process.env.NODE_ENV !== "production") globalDatabase.carteiraPool = pool;
export const database = drizzle(pool, { schema });

import { config } from "dotenv";
import { fileURLToPath } from "node:url";

config({ path: fileURLToPath(new URL("../../../../.env", import.meta.url)), quiet: true });

const port = Number(process.env.API_PORT ?? 3001);
if (!Number.isInteger(port) || port < 1 || port > 65535)
  throw new Error("API_PORT deve ser uma porta válida.");
if (!process.env.DATABASE_URL) throw new Error("DATABASE_URL ausente. Execute npm run setup.");

export const apiConfig = { port, hostname: "127.0.0.1" };

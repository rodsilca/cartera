import { apiConfig } from "./config/env.js";
import { createApp } from "./app.js";
import { pool } from "./db/client.js";

const { recoverImportRuns } = await import("./resources/market-data/market-data.repository.js");
await recoverImportRuns();
const server = createApp();
server.listen(apiConfig.port, apiConfig.hostname, () => {
  console.log(`API local em http://${apiConfig.hostname}:${apiConfig.port}`);
});

for (const signal of ["SIGINT", "SIGTERM"] as const) {
  process.once(signal, () => {
    server.close(() => void pool.end());
    server.closeIdleConnections();
  });
}

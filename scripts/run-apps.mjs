import { spawn } from "node:child_process";
import { config } from "dotenv";

config({ quiet: true });
const mode = process.argv[2] ?? "dev";
if (!["dev", "start"].includes(mode)) throw new Error("Modo de execução inválido.");
process.env.NODE_ENV ??= mode === "start" ? "production" : "development";
const children = [];
let stopping = false;
function stop(code = 0) {
  if (stopping) return;
  stopping = true;
  process.exitCode = code;
  for (const child of children) {
    if (child.exitCode !== null) continue;
    if (process.platform === "win32")
      spawn("taskkill", ["/pid", String(child.pid), "/T", "/F"], {
        windowsHide: true,
        stdio: "ignore",
      });
    else child.kill("SIGTERM");
  }
}
function launch(args, cwd = process.cwd()) {
  const child = spawn(process.execPath, args, {
    cwd,
    stdio: "inherit",
    windowsHide: true,
    env: process.env,
  });
  children.push(child);
  child.once("error", (error) => {
    console.error(error.message);
    stop(1);
  });
  child.once("exit", (code) => stop(code ?? 1));
}
if (mode === "dev") {
  for (const name of ["contracts", "valuation"])
    launch([
      "node_modules/typescript/bin/tsc",
      "-p",
      `packages/${name}/tsconfig.build.json`,
      "--watch",
    ]);
}
launch(
  mode === "dev"
    ? [
        "../../node_modules/tsx/dist/cli.mjs",
        "watch",
        "--include",
        "../../packages/*/dist/**",
        "src/server.ts",
      ]
    : ["dist/server.js"],
  `${process.cwd()}/apps/api`,
);
launch(
  [
    "../../node_modules/next/dist/bin/next",
    mode,
    "--hostname",
    "127.0.0.1",
    "--port",
    process.env.WEB_PORT ?? "3000",
  ],
  `${process.cwd()}/apps/web`,
);
process.once("SIGINT", () => stop());
process.once("SIGTERM", () => stop());

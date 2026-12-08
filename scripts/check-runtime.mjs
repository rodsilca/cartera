import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { setTimeout } from "node:timers/promises";

const mode = process.argv[2] ?? "start";
const child = spawn(process.execPath, ["scripts/run-apps.mjs", mode], {
  env: { ...process.env, WEB_PORT: "3200", API_PORT: "3201", API_URL: "http://127.0.0.1:3201" },
  stdio: "inherit",
  windowsHide: true,
});

async function waitUntilReady(url) {
  for (let attempt = 0; attempt < 90; attempt++) {
    if (child.exitCode !== null) throw new Error("Os processos encerraram antes de iniciar.");
    try {
      const response = await fetch(url, { signal: AbortSignal.timeout(2000) });
      if (response.ok) return response;
    } catch {}
    await setTimeout(500);
  }
  throw new Error(`Aplicação não iniciou: ${url}`);
}

try {
  await waitUntilReady("http://127.0.0.1:3201/health");
  await waitUntilReady("http://127.0.0.1:3200");
  for (const pathname of ["/", "/valuation", "/analises", "/carteira", "/lancamentos"]) {
    assert.equal((await fetch(`http://127.0.0.1:3200${pathname}`)).status, 200);
  }
  const analyses = await fetch("http://127.0.0.1:3200/api/analyses");
  assert.equal(analyses.status, 200);
  assert.ok(Array.isArray(await analyses.json()));
  const invalid = await fetch("http://127.0.0.1:3200/api/analyses", {
    method: "POST",
    headers: { Origin: "http://127.0.0.1:3200" },
    body: "{",
  });
  assert.equal(invalid.status, 400);
  assert.deepEqual(await invalid.json(), { error: "Conteúdo JSON inválido." });
  console.log(`Execução ${mode}: web, API, páginas, proxy e validação HTTP verificados.`);
} finally {
  if (process.platform === "win32") {
    await new Promise((resolve) => {
      const cleanup = spawn("taskkill", ["/pid", String(child.pid), "/T", "/F"], {
        windowsHide: true,
        stdio: "ignore",
      });
      cleanup.on("exit", resolve);
    });
  } else child.kill("SIGTERM");
}

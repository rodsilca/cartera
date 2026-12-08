import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createApp } from "./app.js";

const server = createApp();
let origin: string;

beforeAll(async () => {
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  const address = server.address();
  if (!address || typeof address === "string") throw new Error("API de teste sem endereço.");
  origin = `http://127.0.0.1:${address.port}`;
});

afterAll(async () => {
  server.closeAllConnections();
  await new Promise<void>((resolve, reject) =>
    server.close((error) => (error ? reject(error) : resolve())),
  );
});

describe("API HTTP independente", () => {
  it("responde ao health check sem consultar o banco", async () => {
    const response = await fetch(`${origin}/health`);
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ status: "ok" });
  });

  it.each(["/api/unknown", "/other/analyses", "/other/portfolio"])(
    "rejeita rota desconhecida %s",
    async (pathname) => {
      expect((await fetch(`${origin}${pathname}`)).status).toBe(404);
    },
  );

  it("informa os métodos permitidos", async () => {
    const response = await fetch(`${origin}/api/portfolio`, { method: "PATCH" });
    expect(response.status).toBe(405);
    expect(response.headers.get("allow")).toBe("GET, PUT, DELETE");
  });

  it.each(["/api/market/INVALID", "/api/analyses/invalid-id"])(
    "valida parâmetros antes de acessar o banco %s",
    async (pathname) => {
      expect((await fetch(`${origin}${pathname}`)).status).toBe(400);
    },
  );

  it("rejeita JSON inválido da origem local", async () => {
    const response = await fetch(`${origin}/api/analyses`, {
      method: "POST",
      headers: { Origin: origin },
      body: "{",
    });
    expect(response.status).toBe(400);
    expect(await response.json()).toEqual({ error: "Conteúdo JSON inválido." });
  });

  it("rejeita alterações de origem externa", async () => {
    const response = await fetch(`${origin}/api/portfolio`, {
      method: "PUT",
      headers: { Origin: "https://example.com" },
      body: "{}",
    });
    expect(response.status).toBe(400);
  });

  it("limita o corpo HTTP antes do controller", async () => {
    const response = await fetch(`${origin}/api/analyses`, {
      method: "POST",
      headers: { Origin: origin },
      body: "x".repeat(2_000_001),
    });
    expect(response.status).toBe(413);
  });
});

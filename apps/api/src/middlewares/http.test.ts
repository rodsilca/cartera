import { describe, expect, it } from "vitest";
import { requireLocalMutation } from "./http.js";

describe("Origem das alterações locais", () => {
  it("confere a origem do navegador com o host encaminhado pelo web", () => {
    const request = new Request("http://127.0.0.1:3101/api/portfolio", {
      headers: {
        Host: "127.0.0.1:3101",
        "X-Forwarded-Host": "127.0.0.1:3100",
        Origin: "http://127.0.0.1:3100",
      },
    });
    expect(() => requireLocalMutation(request)).not.toThrow();
  });
  it("aceita Host local mesmo quando Next normaliza a URL interna para localhost", () => {
    const request = new Request("http://localhost:3100/api/portfolio", {
      headers: { Host: "127.0.0.1:3100", Origin: "http://127.0.0.1:3100" },
    });
    expect(() => requireLocalMutation(request)).not.toThrow();
  });
  it.each([null, "https://example.com", "http://127.0.0.1:3001", "null", "invalid"])(
    "rejeita origem ausente ou divergente %s",
    (origin) => {
      const request = new Request("http://localhost:3100/api/portfolio", {
        headers: { Host: "127.0.0.1:3100", ...(origin ? { Origin: origin } : {}) },
      });
      expect(() => requireLocalMutation(request)).toThrow();
    },
  );
});

import { afterEach, expect, it, vi } from "vitest";
import { fetchIbovespa } from "./brapi.js";

afterEach(() => vi.unstubAllGlobals());

it("converte o horário do índice e preserva a variação negativa", async () => {
  vi.stubGlobal(
    "fetch",
    vi
      .fn()
      .mockResolvedValue(
        new Response(
          JSON.stringify({
            results: [
              {
                symbol: "^BVSP",
                regularMarketPrice: 128450.32,
                regularMarketChangePercent: -0.84,
                regularMarketTime: 1700000000,
              },
            ],
          }),
        ),
      ),
  );
  await expect(fetchIbovespa()).resolves.toEqual({
    points: 128450.32,
    change: -0.84,
    time: "2023-11-14T22:13:20.000Z",
  });
});

it("rejeita resposta sem variação e erro do provedor", async () => {
  const fetchMock = vi
    .fn()
    .mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          results: [{ symbol: "^BVSP", regularMarketPrice: 128450, regularMarketTime: 1700000000 }],
        }),
      ),
    )
    .mockResolvedValueOnce(new Response("", { status: 429 }));
  vi.stubGlobal("fetch", fetchMock);
  await expect(fetchIbovespa()).rejects.toThrow();
  await expect(fetchIbovespa()).rejects.toThrow("HTTP 429");
});

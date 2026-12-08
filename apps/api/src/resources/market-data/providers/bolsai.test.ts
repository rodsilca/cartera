import { afterEach, expect, it, vi } from "vitest";
import { findSecurity } from "@carteira/contracts/catalog";

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  vi.resetModules();
});

it("valida identidade direta e converte percentuais sem usar lucro ou ações da Bolsai", async () => {
  vi.stubEnv("BOLSAI_API_KEY", "test-only-key");
  const fetcher = vi
    .fn()
    .mockResolvedValueOnce(
      Response.json({
        queried_ticker: "BBDC3",
        tickers: ["BBDC3", "BBDC4"],
        cvm_code: "906",
        cnpj: "60.746.948/0001-12",
      }),
    )
    .mockResolvedValueOnce(
      Response.json({
        ticker: "BBDC3",
        cvm_code: "906",
        reference_date: "2025-12-31",
        roe: 13.27,
        dividend_payout: 104.78,
        net_income: 1,
        shares_outstanding: 1,
      }),
    );
  vi.stubGlobal("fetch", fetcher);
  const { resolveBolsaiIdentity, fetchBolsaiIndicators } = await import("./bolsai.js");
  expect((await resolveBolsaiIdentity(findSecurity("BBDC3"))).cvmCode).toBe(906);
  const result = await fetchBolsaiIndicators("BBDC3", 906, 2025);
  expect(result.roe?.value).toBe("0.1327");
  expect(result.payout?.value).toBe("1.0478");
  expect(result).not.toHaveProperty("net_income");
  expect(fetcher.mock.calls[1][0]).toContain("reference_date=2025-12-31");
});

it("rejeita período divergente e preserva indicador ausente como nulo", async () => {
  vi.stubEnv("BOLSAI_API_KEY", "test-only-key");
  vi.stubGlobal(
    "fetch",
    vi
      .fn()
      .mockResolvedValueOnce(
        Response.json({
          ticker: "BBDC3",
          cvm_code: "906",
          reference_date: "2026-09-30",
          roe: 10,
          dividend_payout: 30,
        }),
      )
      .mockResolvedValueOnce(
        Response.json({
          ticker: "BBDC3",
          cvm_code: "906",
          reference_date: "2025-12-31",
          roe: null,
          dividend_payout: null,
        }),
      ),
  );
  const { fetchBolsaiIndicators } = await import("./bolsai.js");
  await expect(fetchBolsaiIndicators("BBDC3", 906, 2025)).rejects.toThrow("divergente");
  expect(await fetchBolsaiIndicators("BBDC3", 906, 2025)).toEqual({
    year: 2025,
    roe: null,
    payout: null,
  });
});

it.each([401, 403, 429])(
  "suspende repetição após HTTP %s sem expor a credencial",
  async (status) => {
    vi.stubEnv("BOLSAI_API_KEY", "test-only-key");
    const fetcher = vi.fn().mockResolvedValue(new Response("private response", { status }));
    vi.stubGlobal("fetch", fetcher);
    const { fetchBolsaiIndicators } = await import("./bolsai.js");
    await expect(fetchBolsaiIndicators("BBDC3", 906, 2025)).rejects.toThrow(`HTTP ${status}`);
    await expect(fetchBolsaiIndicators("BBDC3", 906, 2025)).rejects.toThrow("suspensas");
    expect(fetcher).toHaveBeenCalledTimes(1);
  },
);

it("recusa conflito de identidade", async () => {
  vi.stubEnv("BOLSAI_API_KEY", "test-only-key");
  vi.stubGlobal(
    "fetch",
    vi.fn().mockResolvedValue(
      Response.json({
        queried_ticker: "BBDC3",
        tickers: ["BBDC3"],
        cvm_code: "5410",
        cnpj: "84.429.695/0001-11",
      }),
    ),
  );
  const { resolveBolsaiIdentity } = await import("./bolsai.js");
  await expect(resolveBolsaiIdentity(findSecurity("BBDC3"))).rejects.toThrow("conflita");
});

it("usa o preço de resgate do Tesouro com data própria e não substitui ausência por compra", async () => {
  vi.stubEnv("BOLSAI_API_KEY", "test-only-key");
  vi.stubGlobal(
    "fetch",
    vi.fn().mockResolvedValue(
      Response.json({
        reference_date: "2025-11-03",
        bonds: [
          {
            slug: "ipca-2035-05-15",
            bond_type: "Tesouro IPCA+",
            maturity_date: "2035-05-15",
            buy_price: 2800,
            sell_price: 2700.12,
          },
          {
            slug: "prefixado-2031-01-01",
            bond_type: "Tesouro Prefixado",
            maturity_date: "2031-01-01",
            buy_price: 800,
            sell_price: null,
          },
        ],
      }),
    ),
  );
  const { fetchBolsaiTreasury } = await import("./bolsai.js");
  const assets = await fetchBolsaiTreasury();
  expect(vi.mocked(fetch).mock.calls[0][0]).toBe("https://api.usebolsai.com/api/v1/tesouro/");
  expect(assets[0].quote?.value).toBe("2700.12");
  expect(assets[0].quote?.period).toBe("2025-11-03");
  expect(assets[0].assetType).toBe("treasury");
  expect(assets[1].quote).toBeNull();
});

it("rejeita identificação de Tesouro com vencimento divergente", async () => {
  vi.stubEnv("BOLSAI_API_KEY", "test-only-key");
  vi.stubGlobal(
    "fetch",
    vi.fn().mockResolvedValue(
      Response.json({
        reference_date: "2025-11-03",
        bonds: [
          {
            slug: "ipca-2035-05-15",
            bond_type: "Tesouro IPCA+",
            maturity_date: "2040-05-15",
            sell_price: 2700,
          },
        ],
      }),
    ),
  );
  const { fetchBolsaiTreasury } = await import("./bolsai.js");
  await expect(fetchBolsaiTreasury()).rejects.toThrow("divergentes");
});

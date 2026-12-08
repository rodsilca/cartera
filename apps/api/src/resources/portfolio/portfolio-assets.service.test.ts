import { afterEach, expect, it, vi } from "vitest";
import type { StoredAsset } from "./portfolio.repository.js";

const mocks = vi.hoisted(() => ({ quote: vi.fn(), treasury: vi.fn(), persist: vi.fn() }));
vi.mock("../market-data/providers/brapi.js", () => ({
  fetchBrapiQuote: mocks.quote,
  searchBrapiPortfolioAssets: vi.fn(),
}));
vi.mock("../market-data/providers/bolsai.js", () => ({ fetchBolsaiTreasury: mocks.treasury }));
vi.mock("./portfolio.repository.js", () => ({ updateAssetQuote: mocks.persist }));
vi.mock("../market-data/market-data.repository.js", () => ({ getMarketWorkspace: vi.fn() }));
vi.mock("../market-data/market-data.service.js", () => ({ loadMarketData: vi.fn() }));

afterEach(() => {
  vi.resetAllMocks();
  vi.resetModules();
});

const asset: StoredAsset = {
  ticker: "HGLG11",
  assetType: "fii",
  name: "Fixture de FII",
  maturityDate: null,
  checkedAt: new Date(0),
  issues: [],
  quote: {
    value: "150",
    period: "2025-11-03T12:00:00.000Z",
    fetchedAt: "2025-11-03T13:00:00.000Z",
    unit: "BRL",
    source: "Fixture",
    url: "https://example.com/fixture",
    version: "fixture",
    criterion: "Dado sintético de teste",
  },
};

it("preserva valor e data quando uma atualização falha e identifica a pendência", async () => {
  mocks.quote.mockRejectedValue(new Error("Fixture: limite de consultas atingido."));
  const { refreshPortfolioAsset } = await import("./portfolio-assets.service.js");
  const result = await refreshPortfolioAsset(asset, true);
  expect(result.quote).toEqual(asset.quote);
  expect(result.issues).toEqual(["Fixture: limite de consultas atingido."]);
  expect(mocks.persist).toHaveBeenCalledWith(asset.ticker, asset.quote, result.issues);
});

it("não consulta nem altera um saldo manual durante atualização de preços", async () => {
  const { refreshPortfolioAsset } = await import("./portfolio-assets.service.js");
  const manual = { ...asset, assetType: "fixed_income" as const, ticker: "RF-fixture" };
  expect(await refreshPortfolioAsset(manual, true)).toEqual(manual);
  expect(mocks.quote).not.toHaveBeenCalled();
  expect(mocks.treasury).not.toHaveBeenCalled();
  expect(mocks.persist).not.toHaveBeenCalled();
});

it("reutiliza a lista diária do Tesouro em buscas concorrentes sem persistir catálogo", async () => {
  mocks.treasury.mockResolvedValue([
    {
      ticker: "ipca-2035-05-15",
      assetType: "treasury",
      name: "Tesouro IPCA+ 2035",
      maturityDate: "2035-05-15",
      quote: null,
    },
  ]);
  const { searchPortfolioAssets } = await import("./portfolio-assets.service.js");
  const [first, second] = await Promise.all([
    searchPortfolioAssets("treasury", "2035"),
    searchPortfolioAssets("treasury", "IPCA"),
  ]);
  expect(first).toEqual(second);
  expect(first[0]).not.toHaveProperty("quote");
  await searchPortfolioAssets("treasury", "2035");
  expect(mocks.treasury).toHaveBeenCalledTimes(1);
  expect(mocks.persist).not.toHaveBeenCalled();
});

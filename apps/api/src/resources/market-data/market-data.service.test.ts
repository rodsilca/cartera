import { afterEach, expect, it, vi } from "vitest";
import { referenceSnapshot } from "../../../../../tests/fixtures/reference-snapshot.js";
import type { MarketData } from "@carteira/contracts/market-data";

const state = vi.hoisted(() => ({
  markets: new Map<string, MarketData>(),
  importCvm: vi.fn(),
  quote: vi.fn(),
  indicators: vi.fn(),
}));
vi.mock("../../db/client.js", () => ({
  database: {
    insert: () => ({ values: () => ({ returning: async () => [{ id: "test-run" }] }) }),
    update: () => ({ set: () => ({ where: async () => undefined }) }),
  },
}));
vi.mock("./market-data.repository.js", () => ({
  getMarketWorkspace: async (ticker: string) => structuredClone(state.markets.get(ticker) ?? null),
  getCompanyWorkspace: async () => null,
  persistMarketData: async (_security: unknown, market: MarketData) => {
    state.markets.set(market.security.ticker, structuredClone(market));
  },
}));
vi.mock("./providers/cvm.js", () => ({ importCvm: state.importCvm }));
vi.mock("./providers/brapi.js", () => ({
  fetchBrapiQuote: state.quote,
  searchBrapiTickers: vi.fn(),
}));
vi.mock("./providers/bolsai.js", () => ({
  bolsaiRemainingQuota: () => null,
  fetchBolsaiIndicators: state.indicators,
  resolveBolsaiIdentity: vi.fn(),
}));

afterEach(() => {
  state.markets.clear();
  vi.clearAllMocks();
  vi.resetModules();
});

it("devolve dados locais durante coleta, deduplica a tarefa e preserva lucro consolidado quando Bolsai falha", async () => {
  const initial = referenceSnapshot().market;
  state.markets.set("BBDC3", initial);
  let release!: () => void;
  const waiting = new Promise<void>((resolve) => {
    release = resolve;
  });
  state.importCvm.mockImplementation(async () => {
    await waiting;
    return {
      profits: initial.profits,
      capital: initial.capital,
      issues: [],
      observations: [],
      firstYear: 2021,
      lastYear: 2026,
    };
  });
  state.quote.mockResolvedValue(initial.quote);
  state.indicators.mockRejectedValue(new Error("Bolsai: HTTP 429"));
  const { loadMarketData } = await import("./market-data.service.js");
  const local = await loadMarketData("BBDC3", { background: true });
  expect(local.refreshStatus).toBe("running");
  expect(local.profits).toEqual(initial.profits);
  const duplicate = await loadMarketData("BBDC3", { background: true });
  expect(duplicate.refreshStatus).toBe("running");
  release();
  const completed = await loadMarketData("BBDC3");
  expect(completed.capital.net?.value).toBe("10577012028");
  expect(completed.profits.at(-1)?.profit.value).toBe("23924636000");
  expect(completed.issues).toContain("Bolsai: HTTP 429");
  expect(state.importCvm).toHaveBeenCalledTimes(1);
  expect((await loadMarketData("BBDC3", { background: true })).refreshStatus).not.toBe("running");
});

it("mantém a última cotação válida e evita repetição após indisponibilidade", async () => {
  const initial = referenceSnapshot().market;
  initial.checkedAt = new Date().toISOString();
  initial.quoteCheckedAt = "2020-01-01T00:00:00.000Z";
  state.markets.set("BBDC3", initial);
  state.quote.mockRejectedValue(new Error("Cotação: HTTP 429"));
  const { loadMarketData } = await import("./market-data.service.js");
  const result = await loadMarketData("BBDC3");
  expect(result.quote).toEqual(initial.quote);
  expect(result.issues).toContain("Cotação: HTTP 429");
  const cached = await loadMarketData("BBDC3", { background: true });
  expect(cached.refreshStatus).not.toBe("running");
  expect(state.quote).toHaveBeenCalledTimes(1);
  expect(state.importCvm).not.toHaveBeenCalled();
});

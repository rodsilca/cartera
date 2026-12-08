import { describe, it, expect } from "vitest";
import { valuePortfolio } from "./portfolio.model.js";
import type { Observation } from "@carteira/contracts/market-data";

const quote: Observation = {
  value: "16.23",
  period: new Date().toISOString(),
  source: "Fixture de teste",
  url: "https://example.com/fixture",
  criterion: "Teste, não cotação real",
  unit: "BRL",
  fetchedAt: new Date().toISOString(),
  version: "test",
};

describe("Carteira básica", () => {
  it("agrupa por tipo e soma frações e saldos manuais sem completar seções com preço ausente", () => {
    const portfolio = valuePortfolio([
      { ticker: "BBDC3", quantity: "10", averagePrice: "10", quote: { ...quote, value: "12" } },
      {
        ticker: "HGLG11",
        assetType: "fii",
        quantity: "2",
        averagePrice: "100",
        quote: { ...quote, value: "150" },
      },
      { ticker: "BOVA11", assetType: "etf", quantity: "1", averagePrice: "100", quote: null },
      {
        ticker: "ipca-2035-05-15",
        assetType: "treasury",
        quantity: "0.25",
        averagePrice: "2000",
        quote: { ...quote, value: "2400", period: new Date().toISOString().slice(0, 10) },
      },
      {
        ticker: "RF-test",
        assetType: "fixed_income",
        quantity: "1",
        averagePrice: "1000",
        quote: { ...quote, value: "1100", period: "2025-01-01" },
      },
    ]);
    expect(portfolio.invested).toBe("1900");
    expect(portfolio.knownCurrent).toBe("2120");
    expect(portfolio.current).toBeNull();
    expect(portfolio.missing).toBe(1);
    expect(portfolio.sections.map((section) => section.current)).toEqual([
      "120",
      "300",
      null,
      "600",
      "1100",
    ]);
    expect(portfolio.sections.find((section) => section.assetType === "fixed_income")?.stale).toBe(
      0,
    );
    expect(portfolio.sections.find((section) => section.assetType === "treasury")?.stale).toBe(0);
  });
  it("calcula quantidade vezes preço sem arredondamento intermediário", () => {
    const portfolio = valuePortfolio([
      { ticker: "BBDC3", quantity: "100", averagePrice: "12.5", quote },
    ]);
    expect(portfolio.invested).toBe("1250");
    expect(portfolio.current).toBe("1623");
    expect(portfolio.difference).toBe("373");
    expect(portfolio.differencePercent).toBe("0.2984");
  });
  it("não transforma cotação ausente em zero nem apresenta total completo", () => {
    const portfolio = valuePortfolio([
      { ticker: "BBDC3", quantity: "100", averagePrice: "12.5", quote },
      { ticker: "VALE3", quantity: "10", averagePrice: "60", quote: null },
    ]);
    expect(portfolio.invested).toBe("1850");
    expect(portfolio.current).toBeNull();
    expect(portfolio.difference).toBeNull();
    expect(portfolio.knownCurrent).toBe("1623");
    expect(portfolio.missing).toBe(1);
  });
  it("marca cotação antiga e omite percentual com custo zero", () => {
    const portfolio = valuePortfolio([
      {
        ticker: "BBDC3",
        quantity: "100",
        averagePrice: "0",
        quote: { ...quote, period: "2020-01-01T12:00:00.000Z" },
      },
    ]);
    expect(portfolio.stale).toBe(1);
    expect(portfolio.differencePercent).toBeNull();
    expect(portfolio.current).toBe("1623");
  });
});

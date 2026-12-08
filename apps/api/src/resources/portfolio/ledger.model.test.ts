import { describe, it, expect } from "vitest";
import { replayLedger } from "./ledger.model.js";
import { entrySchema } from "./portfolio.schemas.js";
import type { PortfolioEntry } from "@carteira/contracts/portfolio";
const opening = { ticker: "BBDC3", date: "2026-01-01", quantity: "10", averagePrice: "20" };
const buy: PortfolioEntry = {
  id: "a",
  sequence: 1,
  ticker: "BBDC3",
  date: "2026-02-01",
  side: "buy",
  quantity: "10",
  price: "30",
  costs: "10",
};
const sell: PortfolioEntry = {
  ...buy,
  id: "b",
  sequence: 2,
  side: "sell",
  quantity: "5",
  price: "40",
  costs: "5",
};
describe("livro de operações", () => {
  it("recalcula custo médio com taxas e mantém esse custo na venda parcial", () => {
    expect(replayLedger("stock", opening, [buy, sell])).toEqual({
      quantity: "15",
      averagePrice: "25.5000000000000000",
    });
  });
  it("zera a posição sem apagar as operações", () => {
    const entries = [buy, { ...sell, quantity: "20" }];
    expect(replayLedger("stock", opening, entries).quantity).toBe("0");
    expect(entries).toHaveLength(2);
  });
  it("usa ordem de registro para operações no mesmo dia", () => {
    expect(replayLedger("stock", null, [sell, buy]).quantity).toBe("5");
  });
  it("rejeita venda sem saldo e exclusão de compra necessária para venda posterior", () => {
    expect(() => replayLedger("stock", null, [{ ...sell, date: "2026-03-01" }])).toThrow(
      /negativa/,
    );
    expect(() => replayLedger("stock", opening, [{ ...sell, quantity: "11" }])).toThrow(/negativa/);
  });
  it("valida toda a linha do tempo após correção retroativa", () => {
    expect(() => replayLedger("stock", null, [{ ...buy, date: "2026-03-01" }, sell])).toThrow(
      /negativa/,
    );
  });
  it("não presume compras anteriores ao saldo inicial", () => {
    expect(() => replayLedger("stock", { ...opening, date: "2026-04-01" }, [buy])).toThrow(
      /saldo inicial/,
    );
  });
  it("mantém precisão com frações do Tesouro", () => {
    const result = replayLedger("treasury", null, [
      { ...buy, quantity: "0.25", price: "2000", costs: "0.10" },
      { ...sell, quantity: "0.10" },
    ]);
    expect(result).toEqual({ quantity: "0.15", averagePrice: "2000.4000000000000000" });
  });
  it("baixa custo proporcionalmente ao saldo informado antes do resgate", () => {
    const balance = { ...opening, quantity: "1", averagePrice: "1000" };
    expect(
      replayLedger("fixed_income", balance, [
        { ...sell, quantity: "1", price: "550", referenceBalance: "1100" },
      ]),
    ).toEqual({ quantity: "1", averagePrice: "500.0000000000000000" });
    expect(
      replayLedger("fixed_income", balance, [
        { ...sell, quantity: "1", price: "1100", referenceBalance: "1100" },
      ]).quantity,
    ).toBe("0");
  });
  it("bloqueia resgate maior que o saldo informado", () => {
    expect(() =>
      replayLedger("fixed_income", { ...opening, quantity: "1" }, [
        { ...sell, quantity: "1", price: "1200", referenceBalance: "1100" },
      ]),
    ).toThrow(/saldo anterior/);
  });
  it("valida data real, precisão, quantidade e custos", () => {
    const input = { ...buy, id: undefined, assetType: "stock" };
    expect(entrySchema.safeParse(input).success).toBe(true);
    for (const invalid of [
      { date: "2099-01-01" },
      { date: "2026-02-30" },
      { quantity: "-1" },
      { quantity: "0.5" },
      { price: "NaN" },
      { costs: "-1" },
    ])
      expect(entrySchema.safeParse({ ...input, ...invalid }).success).toBe(false);
    expect(entrySchema.safeParse({ ...input, side: "sell", costs: "301" }).success).toBe(false);
  });
});

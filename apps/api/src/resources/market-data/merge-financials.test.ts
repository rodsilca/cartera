import { it, expect } from "vitest";
import { mergeFinancials } from "./merge-financials.js";
import type { Observation } from "@carteira/contracts/market-data";

const observation = (value: string, period: string, version: string): Observation => ({
  value,
  period,
  version,
  unit: "BRL",
  source: "Fixture",
  url: "https://example.com/fixture",
  criterion: "Fixture isolada de teste",
  fetchedAt: new Date().toISOString(),
});

it("falha parcial de importação não regride lucro ou capital já publicados", () => {
  const recent = observation("100", "2024", "DFP 2025-12-31 v2; divulgação 2026-03-25");
  const old = observation("90", "2024", "DFP 2024-12-31 v1; divulgação 2025-02-01");
  const capital = {
    issued: { ...recent, period: "2025-12-31", unit: "shares" as const },
    treasury: null,
  };
  const result = mergeFinancials(
    { profits: [{ year: 2024, profit: recent }], capital },
    {
      profits: [{ year: 2024, profit: old }],
      capital: { issued: { ...old, period: "2024-12-31", unit: "shares" }, treasury: null },
    },
  );
  expect(result.profits[0].profit.value).toBe("100");
  expect(result.capital).toEqual(capital);
});

it("aceita reapresentação mais recente sem usar o horário da coleta como prioridade", () => {
  const original = observation("90", "2022", "DFP 2022-12-31 v1; divulgação 2023-02-09");
  const revised = observation("100", "2022", "DFP 2023-12-31 v1; divulgação 2024-02-07");
  const capital = { issued: null, treasury: null };
  const result = mergeFinancials(
    { profits: [{ year: 2022, profit: original }], capital },
    { profits: [{ year: 2022, profit: revised }], capital },
  );
  expect(result.profits[0].profit.value).toBe("100");
});

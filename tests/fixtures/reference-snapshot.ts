import { findSecurity } from "@carteira/contracts/catalog";
import type { AnalysisSnapshot } from "@carteira/contracts/analyses";
import type { Observation } from "@carteira/contracts/market-data";

const observed = (value: string, unit: Observation["unit"], period: string): Observation => ({
  value,
  unit,
  period,
  source: "Fixture explícita de teste",
  url: "https://example.com/test-fixture",
  criterion: "Cenário histórico da documentação, usado somente em banco de teste isolado.",
  version: "fixture-v1",
  fetchedAt: new Date().toISOString(),
});

export function referenceSnapshot(): AnalysisSnapshot {
  return {
    market: {
      security: findSecurity("BBDC3"),
      profits: [
        [2021, "23380804000"],
        [2022, "21217196000"],
        [2023, "14502765000"],
        [2024, "17542153000"],
        [2025, "23924636000"],
      ].map(([year, value]) => ({
        year: Number(year),
        profit: observed(String(value), "BRL", String(year)),
      })),
      capital: {
        issued: observed("10592012028", "shares", "2025-12-31"),
        treasury: observed("15000000", "shares", "2025-12-31"),
      },
      quote: observed("16.23", "BRL", new Date().toISOString()),
      indicators: [],
      issues: [],
      updatedAt: new Date().toISOString(),
      coverage: { firstYear: 2021, lastYear: 2026 },
    },
    baseYear: 2025,
    adjustments: {},
    assumptions: {
      discountRate: null,
      perpetualGrowth: null,
      growthOverride: null,
      safetyMargin: null,
    },
  };
}

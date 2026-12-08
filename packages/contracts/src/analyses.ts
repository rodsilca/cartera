import type { MarketData, ManualAdjustments, ManualAdjustment } from "./market-data.js";
import type { ValuationResult, ProjectionAdjustment } from "./valuation.js";
export type { ProjectionAdjustment } from "./valuation.js";

export type Assumptions = {
  discountRate: string | null;
  perpetualGrowth: string | null;
  growthOverride: string | null;
  safetyMargin: string | null;
};
export type AnalysisSnapshot = {
  calculationMode?: "spreadsheet";
  shareBasis?: "net";
  market: MarketData;
  baseYear: number;
  adjustments: ManualAdjustments;
  assumptions: Assumptions;
  projections?: ProjectionAdjustment[];
  historyAdjustments?: Record<string, ManualAdjustment>;
};
export type SavedAnalysis = {
  id: string;
  name: string;
  ticker: string;
  createdAt: string;
  modelVersion: string;
  snapshot: AnalysisSnapshot;
  result: ValuationResult;
};
export const emptyAssumptions: Assumptions = {
  discountRate: null,
  perpetualGrowth: null,
  growthOverride: null,
  safetyMargin: null,
};

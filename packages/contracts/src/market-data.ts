export type Observation = {
  value: string;
  source: string;
  url: string;
  period: string;
  fetchedAt: string;
  version: string;
  criterion: string;
  unit: "BRL" | "shares" | "ratio";
  revised?: boolean;
};

export type Security = {
  ticker: string;
  shareClass: string;
  companyName: string;
  cvmCode: number | null;
  cnpj: string | null;
};

export type AnnualProfit = { year: number; profit: Observation };
export type Capital = {
  issued: Observation | null;
  treasury: Observation | null;
  net?: Observation | null;
};
export type AnnualIndicators = {
  year: number;
  payout: Observation | null;
  roe: Observation | null;
};

export type MarketData = {
  security: Security;
  profits: AnnualProfit[];
  capital: Capital;
  indicators: AnnualIndicators[];
  quote: Observation | null;
  issues: string[];
  updatedAt: string | null;
  checkedAt?: string | null;
  quoteCheckedAt?: string | null;
  refreshStatus?: "running" | "complete" | "partial";
  coverage: { firstYear: number; lastYear: number };
};

export const adjustableFields = [
  "profit",
  "payout",
  "roe",
  "issued",
  "treasury",
  "net",
  "quote",
] as const;
export type AdjustableField = (typeof adjustableFields)[number];
export type ManualAdjustment = Observation & { original: Observation | null };
export type ManualAdjustments = Partial<Record<AdjustableField, ManualAdjustment>>;

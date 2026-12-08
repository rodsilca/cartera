export type ValuationInput = {
  baseProfit: string | null;
  payout: string | null;
  roe: string | null;
  discountRate: string | null;
  perpetualGrowth: string | null;
  growthOverride: string | null;
  issuedShares: string | null;
  treasuryShares: string | null;
  quote: string | null;
  safetyMargin: string | null;
};

export type ValuationResult = {
  status: "incomplete" | "invalid" | "non-economic" | "valid";
  errors: string[];
  warnings: string[];
  calculatedGrowth: string | null;
  appliedGrowth: string | null;
  shares: string | null;
  projections: { offset: number; profit: string; presentValue: string; growth?: string | null }[];
  terminalValue: string | null;
  terminalPresentValue: string | null;
  companyValue: string | null;
  pricePerShare: string | null;
  indicator: string | null;
  ceilingPrice: string | null;
};

export type ProjectionAdjustment = { profit: string | null; growth: string | null };

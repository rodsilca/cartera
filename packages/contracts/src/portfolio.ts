import type { Observation } from "./market-data.js";

export const assetTypes = ["stock", "fii", "etf", "treasury", "fixed_income"] as const;
export type AssetType = (typeof assetTypes)[number];
export const assetTypeLabels: Record<AssetType, string> = {
  stock: "Ações",
  fii: "FIIs",
  etf: "ETFs",
  treasury: "Tesouro Direto",
  fixed_income: "Renda fixa privada",
};

export type PortfolioAsset = {
  ticker: string;
  assetType: AssetType;
  name: string;
  maturityDate: string | null;
};

export type PortfolioPosition = {
  ticker: string;
  assetType: AssetType;
  name: string;
  maturityDate: string | null;
  quantity: string;
  averagePrice: string;
  quote: Observation | null;
  invested: string;
  current: string | null;
  difference: string | null;
  differencePercent: string | null;
  stale: boolean;
};

export type PortfolioTotals = {
  rows: PortfolioPosition[];
  invested: string;
  current: string | null;
  knownCurrent: string;
  difference: string | null;
  differencePercent: string | null;
  missing: number;
  stale: number;
  issues: string[];
};

export type PortfolioSection = PortfolioTotals & { assetType: AssetType };
export type Portfolio = PortfolioTotals & { sections: PortfolioSection[] };

export type PortfolioEntry = {
  sequence?: number;
  id: string;
  ticker: string;
  side: "buy" | "sell";
  date: string;
  quantity: string;
  price: string;
  costs: string;
  referenceBalance?: string | null;
};
export type OpeningBalance = {
  ticker: string;
  date: string;
  quantity: string;
  averagePrice: string;
};
export type PortfolioHistory = {
  entries: PortfolioEntry[];
  openings: OpeningBalance[];
  assets: PortfolioAsset[];
  observations: { date: string; portfolio: Portfolio; capturedAt: string }[];
};

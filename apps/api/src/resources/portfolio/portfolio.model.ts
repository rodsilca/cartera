import { decimal } from "@carteira/valuation/decimal";
import { isStaleQuote } from "@carteira/contracts/freshness";
import type { Observation } from "@carteira/contracts/market-data";
import {
  assetTypes,
  type AssetType,
  type Portfolio,
  type PortfolioTotals,
} from "@carteira/contracts/portfolio";

export type PositionInput = {
  ticker: string;
  quantity: string;
  averagePrice: string;
  quote: Observation | null;
  assetType?: AssetType;
  name?: string;
  maturityDate?: string | null;
  issues?: string[];
};

function valuePositions(positions: PositionInput[]): PortfolioTotals {
  const rows = positions.map((position) => {
    const invested = decimal(position.quantity).times(position.averagePrice);
    const current = position.quote ? decimal(position.quantity).times(position.quote.value) : null;
    const difference = current?.minus(invested) ?? null;
    return {
      ...position,
      assetType: position.assetType ?? "stock",
      name: position.name ?? position.ticker,
      maturityDate: position.maturityDate ?? null,
      invested: invested.toFixed(),
      current: current?.toFixed() ?? null,
      difference: difference?.toFixed() ?? null,
      differencePercent: difference && invested.gt(0) ? difference.div(invested).toFixed() : null,
      stale: position.quote
        ? position.assetType === "fixed_income"
          ? false
          : position.assetType === "treasury"
            ? Date.now() - Date.parse(position.quote.period) > 4 * 86400000
            : isStaleQuote(position.quote.period)
        : false,
    };
  });
  const invested = rows.reduce((total, row) => total.plus(row.invested), decimal(0));
  const knownCurrent = rows.reduce((total, row) => total.plus(row.current ?? 0), decimal(0));
  const missing = rows.filter((row) => row.current == null).length;
  const stale = rows.filter((row) => row.stale).length;
  const current = missing ? null : knownCurrent;
  return {
    rows,
    invested: invested.toFixed(),
    current: current?.toFixed() ?? null,
    knownCurrent: knownCurrent.toFixed(),
    difference: current?.minus(invested).toFixed() ?? null,
    differencePercent:
      current && invested.gt(0) ? current.minus(invested).div(invested).toFixed() : null,
    missing,
    stale,
    issues: positions.flatMap((position) =>
      (position.issues ?? []).map((issue) => `${position.name ?? position.ticker}: ${issue}`),
    ),
  };
}

export function valuePortfolio(positions: PositionInput[]): Portfolio {
  return {
    ...valuePositions(positions),
    sections: assetTypes.map((assetType) => ({
      assetType,
      ...valuePositions(
        positions.filter((position) => (position.assetType ?? "stock") === assetType),
      ),
    })),
  };
}

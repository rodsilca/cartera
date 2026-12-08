import { sql } from "drizzle-orm";
import {
  pgTable,
  bigserial,
  text,
  integer,
  timestamp,
  jsonb,
  uuid,
  numeric,
  index,
  uniqueIndex,
  check,
} from "drizzle-orm/pg-core";
import type { MarketData, Observation } from "@carteira/contracts/market-data";
import type { AnalysisSnapshot } from "@carteira/contracts/analyses";
import type { ValuationResult } from "@carteira/valuation/model";
import type { AssetType, Portfolio } from "@carteira/contracts/portfolio";

export const companies = pgTable("companies", {
  cvmCode: integer("cvm_code").primaryKey(),
  name: text("name").notNull(),
  cnpj: text("cnpj").notNull().unique(),
});

export const securities = pgTable("securities", {
  ticker: text("ticker").primaryKey(),
  cvmCode: integer("cvm_code").references(() => companies.cvmCode),
  shareClass: text("share_class").notNull(),
});

export const financialObservations = pgTable(
  "financial_observations",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    cvmCode: integer("cvm_code")
      .notNull()
      .references(() => companies.cvmCode),
    kind: text("kind").notNull(),
    period: text("period").notNull(),
    version: text("version").notNull(),
    value: numeric("value", { precision: 60, scale: 20 }).notNull(),
    observation: jsonb("observation").$type<Observation>().notNull(),
    fingerprint: text("fingerprint").notNull(),
    collectedAt: timestamp("collected_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex("observations_fingerprint_idx").on(table.fingerprint),
    index("observations_company_period_idx").on(table.cvmCode, table.period),
  ],
);

export const marketWorkspaces = pgTable("market_workspaces", {
  ticker: text("ticker")
    .primaryKey()
    .references(() => securities.ticker),
  data: jsonb("data").$type<MarketData>().notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
});

export const quotes = pgTable(
  "quotes",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    ticker: text("ticker")
      .notNull()
      .references(() => securities.ticker),
    price: numeric("price", { precision: 40, scale: 16 }).notNull(),
    observation: jsonb("observation").$type<Observation>().notNull(),
    collectedAt: timestamp("collected_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [index("quotes_ticker_date_idx").on(table.ticker, table.collectedAt)],
);

export const analyses = pgTable(
  "analyses",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    name: text("name").notNull(),
    ticker: text("ticker")
      .notNull()
      .references(() => securities.ticker),
    modelVersion: text("model_version").notNull(),
    snapshot: jsonb("snapshot").$type<AnalysisSnapshot>().notNull(),
    result: jsonb("result").$type<ValuationResult>().notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [index("analyses_ticker_created_idx").on(table.ticker, table.createdAt)],
);

export const portfolioAssets = pgTable(
  "portfolio_assets",
  {
    ticker: text("ticker").primaryKey(),
    assetType: text("asset_type").$type<AssetType>().notNull(),
    name: text("name").notNull(),
    maturityDate: text("maturity_date"),
    quote: jsonb("quote").$type<Observation>(),
    checkedAt: timestamp("checked_at", { withTimezone: true }),
    issues: jsonb("issues").$type<string[]>().notNull().default([]),
  },
  (table) => [
    check(
      "portfolio_asset_type_valid",
      sql`${table.assetType} in ('stock', 'fii', 'etf', 'treasury', 'fixed_income')`,
    ),
  ],
);

export const positions = pgTable(
  "positions",
  {
    ticker: text("ticker")
      .primaryKey()
      .references(() => portfolioAssets.ticker),
    quantity: numeric("quantity", { precision: 38, scale: 8 }).notNull(),
    averagePrice: numeric("average_price", { precision: 40, scale: 16 }).notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    check("quantity_positive", sql`${table.quantity} > 0`),
    check("average_price_nonnegative", sql`${table.averagePrice} >= 0`),
  ],
);

export const importRuns = pgTable("import_runs", {
  id: uuid("id").defaultRandom().primaryKey(),
  cvmCode: integer("cvm_code")
    .notNull()
    .references(() => companies.cvmCode),
  status: text("status").notNull(),
  details: jsonb("details").$type<string[]>().notNull(),
  startedAt: timestamp("started_at", { withTimezone: true }).defaultNow().notNull(),
  finishedAt: timestamp("finished_at", { withTimezone: true }),
});

export const openingBalances = pgTable("opening_balances", {
  ticker: text("ticker")
    .primaryKey()
    .references(() => portfolioAssets.ticker),
  date: text("date").notNull(),
  quantity: numeric("quantity", { precision: 38, scale: 8 }).notNull(),
  averagePrice: numeric("average_price", { precision: 40, scale: 16 }).notNull(),
});

export const portfolioEntries = pgTable(
  "portfolio_entries",
  {
    sequence: bigserial("sequence", { mode: "number" }).notNull(),
    id: uuid("id").primaryKey(),
    ticker: text("ticker")
      .notNull()
      .references(() => portfolioAssets.ticker),
    side: text("side").$type<"buy" | "sell">().notNull(),
    date: text("date").notNull(),
    quantity: numeric("quantity", { precision: 38, scale: 8 }).notNull(),
    price: numeric("price", { precision: 40, scale: 16 }).notNull(),
    costs: numeric("costs", { precision: 40, scale: 16 }).notNull(),
    referenceBalance: numeric("reference_balance", { precision: 40, scale: 16 }),
  },
  (table) => [
    index("entries_ticker_date_idx").on(table.ticker, table.date),
    check("entry_side_valid", sql`${table.side} in ('buy', 'sell')`),
    check(
      "entry_values_valid",
      sql`${table.quantity} > 0 and ${table.price} >= 0 and ${table.costs} >= 0`,
    ),
  ],
);

export const portfolioObservations = pgTable("portfolio_observations", {
  date: text("date").primaryKey(),
  portfolio: jsonb("portfolio").$type<Portfolio>().notNull(),
  capturedAt: timestamp("captured_at", { withTimezone: true }).defaultNow().notNull(),
});

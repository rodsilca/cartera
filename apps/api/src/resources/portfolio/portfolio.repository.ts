import { eq, sql } from "drizzle-orm";
import { database } from "../../db/client.js";
import {
  positions,
  portfolioAssets,
  openingBalances,
  portfolioEntries,
  portfolioObservations,
} from "../../db/schema.js";
import type { Observation } from "@carteira/contracts/market-data";
import type { Portfolio, PortfolioEntry, PortfolioAsset } from "@carteira/contracts/portfolio";
import { replayLedger, ledgerError } from "./ledger.model.js";
import { portfolioToday } from "./portfolio.schemas.js";
export type StoredAsset = PortfolioAsset & {
  quote: Observation | null;
  checkedAt: Date | null;
  issues: string[];
};
export async function listPositions() {
  return database
    .select({
      ticker: positions.ticker,
      quantity: positions.quantity,
      averagePrice: positions.averagePrice,
      assetType: portfolioAssets.assetType,
      name: portfolioAssets.name,
      maturityDate: portfolioAssets.maturityDate,
      quote: portfolioAssets.quote,
      checkedAt: portfolioAssets.checkedAt,
      issues: portfolioAssets.issues,
    })
    .from(positions)
    .innerJoin(portfolioAssets, eq(positions.ticker, portfolioAssets.ticker))
    .orderBy(positions.ticker);
}
export async function findPortfolioAsset(ticker: string): Promise<StoredAsset | null> {
  return (
    (
      await database
        .select()
        .from(portfolioAssets)
        .where(eq(portfolioAssets.ticker, ticker))
        .limit(1)
    )[0] ?? null
  );
}
export async function updateAssetQuote(
  ticker: string,
  quote: Observation | null,
  issues: string[],
) {
  await database
    .update(portfolioAssets)
    .set({ quote, issues, checkedAt: new Date() })
    .where(eq(portfolioAssets.ticker, ticker));
}
export async function upsertPosition(
  input: {
    ticker: string;
    quantity: string;
    averagePrice: string;
  },
  asset: StoredAsset,
  openingDate = portfolioToday(),
) {
  await database.transaction(async (transaction) => {
    await transaction.execute(sql`select pg_advisory_xact_lock(741902)`);
    await transaction
      .insert(portfolioAssets)
      .values(asset)
      .onConflictDoUpdate({
        target: portfolioAssets.ticker,
        set: {
          name: asset.name,
          maturityDate: asset.maturityDate,
          quote: asset.quote,
          checkedAt: asset.checkedAt,
          issues: asset.issues,
        },
      });
    const opening = { ...input, date: openingDate };
    await transaction
      .insert(openingBalances)
      .values(opening)
      .onConflictDoUpdate({ target: openingBalances.ticker, set: opening });
    const entries = await transaction
      .select()
      .from(portfolioEntries)
      .where(eq(portfolioEntries.ticker, input.ticker));
    const balance = replayLedger(asset.assetType, opening, entries);
    await transaction.delete(positions).where(eq(positions.ticker, input.ticker));
    if (balance.quantity !== "0")
      await transaction.insert(positions).values({ ticker: input.ticker, ...balance });
  });
}
export async function removePosition(ticker: string) {
  await database.transaction(async (transaction) => {
    await transaction.execute(sql`select pg_advisory_xact_lock(741902)`);
    const entries = await transaction
      .select()
      .from(portfolioEntries)
      .where(eq(portfolioEntries.ticker, ticker));
    if (entries.length)
      ledgerError(
        "Esta posição possui lançamentos. Registre uma venda ou corrija os lançamentos no histórico.",
      );
    await transaction.delete(positions).where(eq(positions.ticker, ticker));
    await transaction.delete(openingBalances).where(eq(openingBalances.ticker, ticker));
  });
}
export async function saveEntry(
  entry: PortfolioEntry | null,
  asset: StoredAsset | null,
  removeId?: string,
  updateOnly = false,
) {
  await database.transaction(async (transaction) => {
    await transaction.execute(sql`select pg_advisory_xact_lock(741902)`);
    const id = entry?.id ?? removeId!;
    const old = (
      await transaction.select().from(portfolioEntries).where(eq(portfolioEntries.id, id))
    )[0];
    if ((removeId || updateOnly) && !old) ledgerError("Lançamento não encontrado.");
    if (old && entry && old.ticker !== entry.ticker)
      ledgerError("Não é possível trocar o ativo de um lançamento. Exclua e registre novamente.");
    if (asset) await transaction.insert(portfolioAssets).values(asset).onConflictDoNothing();
    const ticker = entry?.ticker ?? old!.ticker;
    const stored = (
      await transaction.select().from(portfolioAssets).where(eq(portfolioAssets.ticker, ticker))
    )[0];
    if (!stored) ledgerError("Ativo não encontrado.");
    if (entry)
      await transaction
        .insert(portfolioEntries)
        .values(entry)
        .onConflictDoUpdate({ target: portfolioEntries.id, set: entry });
    else await transaction.delete(portfolioEntries).where(eq(portfolioEntries.id, id));
    const opening =
      (
        await transaction.select().from(openingBalances).where(eq(openingBalances.ticker, ticker))
      )[0] ?? null;
    const entries = await transaction
      .select()
      .from(portfolioEntries)
      .where(eq(portfolioEntries.ticker, ticker));
    const balance = replayLedger(stored.assetType, opening, entries);
    await transaction.delete(positions).where(eq(positions.ticker, ticker));
    if (balance.quantity !== "0")
      await transaction.insert(positions).values({ ticker, ...balance });
    if (stored.assetType === "fixed_income")
      await transaction
        .update(portfolioAssets)
        .set({
          quote: null,
          issues: ["Saldo pendente após movimentação. Informe o novo saldo manual."],
        })
        .where(eq(portfolioAssets.ticker, ticker));
  });
}
export async function readHistory() {
  const [entries, openings, assets, observations] = await Promise.all([
    database
      .select()
      .from(portfolioEntries)
      .orderBy(portfolioEntries.date, portfolioEntries.sequence),
    database.select().from(openingBalances),
    database
      .select({
        ticker: portfolioAssets.ticker,
        assetType: portfolioAssets.assetType,
        name: portfolioAssets.name,
        maturityDate: portfolioAssets.maturityDate,
      })
      .from(portfolioAssets),
    database.select().from(portfolioObservations).orderBy(portfolioObservations.date),
  ]);
  return {
    entries,
    openings,
    assets,
    observations: observations.map((row) => ({ ...row, capturedAt: row.capturedAt.toISOString() })),
  };
}
export async function capturePortfolio(
  value: (rows: Awaited<ReturnType<typeof listPositions>>) => Portfolio,
) {
  return database.transaction(async (transaction) => {
    await transaction.execute(sql`select pg_advisory_xact_lock(741902)`);
    const rows = await transaction
      .select({
        ticker: positions.ticker,
        quantity: positions.quantity,
        averagePrice: positions.averagePrice,
        assetType: portfolioAssets.assetType,
        name: portfolioAssets.name,
        maturityDate: portfolioAssets.maturityDate,
        quote: portfolioAssets.quote,
        checkedAt: portfolioAssets.checkedAt,
        issues: portfolioAssets.issues,
      })
      .from(positions)
      .innerJoin(portfolioAssets, eq(positions.ticker, portfolioAssets.ticker));
    const portfolio = value(rows);
    const observation = { date: portfolioToday(), portfolio, capturedAt: new Date() };
    await transaction
      .insert(portfolioObservations)
      .values(observation)
      .onConflictDoUpdate({ target: portfolioObservations.date, set: observation });
    return portfolio;
  });
}

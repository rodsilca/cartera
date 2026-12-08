import type { Portfolio } from "@carteira/contracts/portfolio";
import { randomUUID } from "node:crypto";
import { z } from "zod";
import {
  listPositions,
  upsertPosition as persistPosition,
  removePosition,
  findPortfolioAsset,
  type StoredAsset,
  saveEntry,
  readHistory,
  capturePortfolio,
  updateAssetQuote,
} from "./portfolio.repository.js";
import { valuePortfolio } from "./portfolio.model.js";
import { refreshPortfolioAsset, resolvePortfolioAsset } from "./portfolio-assets.service.js";
import { entrySchema, entryDate, positionSchema } from "./portfolio.schemas.js";
export { removePosition };
export async function upsertPosition(request: unknown) {
  const input = positionSchema.parse(request);
  const ticker = input.ticker ?? `RF-${randomUUID()}`;
  let asset = await findPortfolioAsset(ticker);
  if (asset && asset.assetType !== input.assetType)
    throw new z.ZodError([
      {
        code: "custom",
        path: ["assetType"],
        message: "O tipo de um ativo cadastrado não pode ser alterado.",
      },
    ]);
  if (input.assetType === "fixed_income") {
    if (input.ticker && !asset)
      throw new z.ZodError([
        { code: "custom", path: ["ticker"], message: "Investimento manual não encontrado." },
      ]);
    asset = {
      ticker,
      assetType: "fixed_income",
      name: input.name!,
      maturityDate: input.maturityDate ?? null,
      quote:
        input.currentValue == null
          ? null
          : {
              value: input.currentValue,
              source: "Saldo manual",
              url: "http://127.0.0.1/portfolio/manual",
              period: input.balanceDate!,
              fetchedAt: new Date().toISOString(),
              version: "manual-balance-v1",
              criterion:
                "Saldo total informado pelo usuário. Não é cotação de mercado nem rendimento calculado.",
              unit: "BRL",
            },
      checkedAt: new Date(),
      issues: [],
    } satisfies StoredAsset;
  } else asset ??= await resolvePortfolioAsset(input.assetType, ticker);
  await persistPosition(
    {
      ticker,
      quantity: input.assetType === "fixed_income" ? "1" : input.quantity!,
      averagePrice: input.averagePrice,
    },
    asset,
    entryDate.parse(
      (request as { openingDate?: string }).openingDate ??
        new Intl.DateTimeFormat("en-CA", { timeZone: "America/Manaus" }).format(new Date()),
    ),
  );
}
export async function readPortfolio(refreshQuotes = false): Promise<Portfolio> {
  const stored = await listPositions();
  for (const position of stored) {
    const refreshed = await refreshPortfolioAsset(position, refreshQuotes);
    if (position.assetType === "stock")
      await updateAssetQuote(position.ticker, refreshed.quote, refreshed.issues);
  }
  return capturePortfolio(valuePortfolio);
}
export { readHistory };
export async function writeEntry(request: unknown) {
  const input = entrySchema.parse(request);
  const ticker = input.ticker ?? (input.assetType === "fixed_income" ? `RF-${randomUUID()}` : "");
  let asset = await findPortfolioAsset(ticker);
  if (asset && asset.assetType !== input.assetType)
    throw new z.ZodError([{ code: "custom", path: [], message: "Tipo de ativo incompatível." }]);
  if (!asset) {
    if (input.side === "sell")
      throw new z.ZodError([
        { code: "custom", path: [], message: "Selecione um investimento cadastrado para vender." },
      ]);
    if (input.assetType === "fixed_income") {
      if (input.ticker || !input.name)
        throw new z.ZodError([
          { code: "custom", path: [], message: "Informe o nome do novo investimento." },
        ]);
      asset = {
        ticker,
        assetType: input.assetType,
        name: input.name,
        maturityDate: input.maturityDate ?? null,
        quote: null,
        checkedAt: null,
        issues: [],
      };
    } else {
      positionSchema.parse({
        ticker,
        assetType: input.assetType,
        quantity: input.quantity,
        averagePrice: input.price,
      });
      asset = await resolvePortfolioAsset(input.assetType, ticker);
    }
  }
  await saveEntry(
    {
      id: input.id ?? randomUUID(),
      ticker,
      side: input.side,
      date: input.date,
      quantity: input.quantity,
      price: input.price,
      costs: input.costs,
      referenceBalance: input.referenceBalance,
    },
    asset,
    undefined,
    !!input.id,
  );
}
export async function deleteEntry(id: string) {
  await saveEntry(null, null, z.uuid().parse(id));
}

import { z } from "zod";
import type { AssetType, PortfolioAsset } from "@carteira/contracts/portfolio";
import { fetchBrapiQuote, searchBrapiPortfolioAssets } from "../market-data/providers/brapi.js";
import { fetchBolsaiTreasury } from "../market-data/providers/bolsai.js";
import { getMarketWorkspace } from "../market-data/market-data.repository.js";
import { loadMarketData } from "../market-data/market-data.service.js";
import { updateAssetQuote, type StoredAsset } from "./portfolio.repository.js";

let treasuryCache: {
  assets: Awaited<ReturnType<typeof fetchBolsaiTreasury>>;
  expiresAt: number;
} | null = null;
let treasuryRequest: ReturnType<typeof fetchBolsaiTreasury> | null = null;
let treasuryRetryAt = 0;

async function treasuryAssets() {
  if (treasuryCache && Date.now() < treasuryCache.expiresAt) return treasuryCache.assets;
  if (Date.now() < treasuryRetryAt)
    throw new Error("Tesouro: consulta temporariamente indisponível; tente mais tarde.");
  if (treasuryRequest) return treasuryRequest;
  treasuryRequest = fetchBolsaiTreasury();
  try {
    const assets = await treasuryRequest;
    treasuryCache = { assets, expiresAt: Date.now() + 6 * 3600000 };
    return assets;
  } catch (error) {
    treasuryRetryAt = Date.now() + 5 * 60000;
    throw error;
  } finally {
    treasuryRequest = null;
  }
}

export async function searchPortfolioAssets(
  assetType: AssetType,
  query: string,
): Promise<PortfolioAsset[]> {
  if (assetType === "fixed_income") return [];
  if (assetType === "treasury") {
    const assets = await treasuryAssets();
    const normalized = query.toLocaleLowerCase("pt-BR");
    return assets
      .filter(
        (asset) =>
          asset.name.toLocaleLowerCase("pt-BR").includes(normalized) ||
          asset.ticker.includes(normalized),
      )
      .map(({ quote, ...asset }) => asset);
  }
  if (!query) return [];
  return searchBrapiPortfolioAssets(query.toUpperCase(), assetType);
}

export async function resolvePortfolioAsset(
  assetType: AssetType,
  ticker: string,
): Promise<StoredAsset> {
  if (assetType === "stock") {
    const market = await loadMarketData(ticker, { quotesOnly: true });
    return {
      ticker,
      assetType,
      name: market.security.companyName,
      maturityDate: null,
      quote: market.quote,
      checkedAt: new Date(),
      issues: market.issues.filter((issue) => issue.startsWith("Cotação:")),
    };
  }
  const asset = (await searchPortfolioAssets(assetType, ticker)).find(
    (item) => item.ticker === ticker,
  );
  if (!asset)
    throw new z.ZodError([
      {
        code: "custom",
        path: ["ticker"],
        message: "Ativo não encontrado nesta categoria. Busque e selecione novamente.",
      },
    ]);
  return { ...asset, quote: null, checkedAt: null, issues: [] };
}

const quoteUpdates = new Map<string, Promise<StoredAsset>>();

export async function refreshPortfolioAsset(
  asset: StoredAsset,
  refresh: boolean,
): Promise<StoredAsset> {
  if (asset.assetType === "fixed_income") return asset;
  if (asset.assetType === "stock") {
    const market = refresh
      ? await loadMarketData(asset.ticker, { quotesOnly: true })
      : await getMarketWorkspace(asset.ticker);
    return {
      ...asset,
      quote: market?.quote ?? asset.quote,
      issues: market?.issues.filter((issue) => issue.startsWith("Cotação:")) ?? [],
    };
  }
  const cacheDuration = asset.assetType === "treasury" ? 6 * 3600000 : 30 * 60000;
  if (!refresh || (asset.checkedAt && Date.now() - asset.checkedAt.getTime() < cacheDuration))
    return asset;
  const pending = quoteUpdates.get(asset.ticker);
  if (pending) return pending;
  const task = (async () => {
    let quote = asset.quote;
    const issues: string[] = [];
    try {
      if (asset.assetType === "treasury") {
        const current = (await treasuryAssets()).find((item) => item.ticker === asset.ticker);
        if (!current)
          throw new Error("Tesouro: título ausente na publicação atual. Último preço preservado.");
        quote = current.quote;
        if (!quote) issues.push("Tesouro: preço de resgate indisponível na publicação atual.");
      } else quote = await fetchBrapiQuote(asset.ticker);
      if (quote && asset.quote && Date.parse(quote.period) < Date.parse(asset.quote.period)) {
        quote = asset.quote;
        issues.push("Cotação anterior à armazenada; último preço preservado.");
      }
    } catch (error) {
      issues.push(
        error instanceof Error ? error.message : "Preço indisponível. Último dado preservado.",
      );
    }
    await updateAssetQuote(asset.ticker, quote, issues);
    return { ...asset, quote, issues, checkedAt: new Date() };
  })();
  quoteUpdates.set(asset.ticker, task);
  try {
    return await task;
  } finally {
    quoteUpdates.delete(asset.ticker);
  }
}

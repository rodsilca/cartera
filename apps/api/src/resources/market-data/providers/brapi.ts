import { z } from "zod";

import { decimal } from "@carteira/valuation/decimal";

import type { Observation } from "@carteira/contracts/market-data";
import type { AssetType, PortfolioAsset } from "@carteira/contracts/portfolio";

const quoteSchema = z.object({
  results: z.array(
    z.object({
      symbol: z.string(),

      currency: z.string(),

      regularMarketPrice: z.number().positive(),

      regularMarketTime: z.union([z.string(), z.number()]),
    }),
  ),
});

const tokenlessTickers = new Set(["PETR4", "VALE3", "ITUB4", "MGLU3"]);

export async function fetchIbovespa() {
  const token = process.env.BRAPI_TOKEN?.trim();
  const response = await fetch("https://brapi.dev/api/quote/%5EBVSP", {
    headers: token ? { Authorization: `Bearer ${token}` } : {},
    signal: AbortSignal.timeout(15000),
    cache: "no-store",
  });
  if (!response.ok) throw new Error(`Ibovespa indisponível: HTTP ${response.status}.`);
  const schema = z.object({
    results: z.array(
      z.object({
        symbol: z.literal("^BVSP"),
        regularMarketPrice: z.number().positive(),
        regularMarketChangePercent: z.number().finite(),
        regularMarketTime: z.union([z.string(), z.number()]),
      }),
    ),
  });
  const result = schema.parse(await response.json()).results[0];
  if (!result) throw new Error("Ibovespa indisponível.");
  const time = new Date(
    typeof result.regularMarketTime === "number"
      ? result.regularMarketTime * 1000
      : result.regularMarketTime,
  );
  if (!Number.isFinite(time.getTime()) || time.getTime() > Date.now() + 300000)
    throw new Error("Horário do Ibovespa inválido.");
  return {
    points: result.regularMarketPrice,
    change: result.regularMarketChangePercent,
    time: time.toISOString(),
  };
}

export async function fetchBrapiQuote(ticker: string): Promise<Observation> {
  const token = process.env.BRAPI_TOKEN?.trim();

  if (!token && !tokenlessTickers.has(ticker))
    throw new Error(
      "Cotação: configure BRAPI_TOKEN no .env com uma conta gratuita, ou informe uma cotação manual com fonte e horário.",
    );

  const response = await fetch(`https://brapi.dev/api/quote/${encodeURIComponent(ticker)}`, {
    headers: token ? { Authorization: `Bearer ${token}` } : {},

    signal: AbortSignal.timeout(15000),

    cache: "no-store",
  });

  if (response.status === 429)
    throw new Error(
      "Cotação: limite da brapi atingido. Última cotação preservada; tente mais tarde.",
    );

  if (!response.ok)
    throw new Error(
      `Cotação: brapi respondeu HTTP ${response.status}. Verifique token e disponibilidade do plano.`,
    );

  const body = quoteSchema.safeParse(await response.json());

  if (!body.success)
    throw new Error("Cotação: resposta da brapi incompleta ou em formato não suportado.");

  const quote = body.data.results.find((item) => item.symbol === ticker && item.currency === "BRL");

  if (!quote) throw new Error("Cotação: ticker ou moeda divergente na resposta; dado rejeitado.");

  const time = new Date(
    typeof quote.regularMarketTime === "number"
      ? quote.regularMarketTime * 1000
      : quote.regularMarketTime,
  );

  if (!Number.isFinite(time.getTime()) || time.getTime() > Date.now() + 5 * 60000)
    throw new Error("Cotação: horário inválido retornado pelo provedor.");

  return {
    value: decimal(String(quote.regularMarketPrice)).toFixed(),

    source: "brapi",

    url: `https://brapi.dev/api/quote/${ticker}`,

    period: time.toISOString(),

    fetchedAt: new Date().toISOString(),

    version: "quote-v1",

    criterion: "Cotação fornecida pela brapi. Plano gratuito: atraso aproximado de 30 minutos.",

    unit: "BRL",
  };
}

const tickerListSchema = z.object({
  results: z.array(
    z.object({
      symbol: z.string(),
      name: z.string(),
      assetType: z.string(),
      subType: z.string(),
      isActive: z.boolean(),
    }),
  ),
});

export async function searchBrapiTickers(query: string) {
  const parameters = new URLSearchParams({
    search: query,
    type: "stock",
    subType: "stock",
    limit: "2000",
    sortBy: "symbol",
    sortOrder: "asc",
  });

  const response = await fetch(`https://brapi.dev/api/v2/tickers?${parameters}`, {
    signal: AbortSignal.timeout(15000),
  });

  if (!response.ok)
    throw new Error(
      `Busca indisponível: brapi respondeu HTTP ${response.status}. Tente novamente.`,
    );

  const body = tickerListSchema.parse(await response.json());

  return body.results
    .filter(
      (item) =>
        item.isActive &&
        item.assetType === "stock" &&
        item.subType === "stock" &&
        /^[A-Z]{4}[3-8]$/.test(item.symbol) &&
        item.symbol.includes(query),
    )
    .map((item) => ({
      ticker: item.symbol,
      companyName: item.name,
      shareClass: item.symbol.endsWith("3") ? "ON" : "PN",
      cvmCode: null,
      cnpj: null,
    }));
}

export async function searchBrapiPortfolioAssets(
  query: string,
  assetType: Extract<AssetType, "stock" | "fii" | "etf">,
): Promise<PortfolioAsset[]> {
  const parameters = new URLSearchParams({
    search: query,
    type: assetType === "stock" ? "stock" : "fund",
    subType: assetType,
    limit: "50",
    sortBy: "symbol",
    sortOrder: "asc",
  });
  const response = await fetch(`https://brapi.dev/api/v2/tickers?${parameters}`, {
    signal: AbortSignal.timeout(15000),
  });
  if (!response.ok) throw new Error(`Busca de ativos indisponível: HTTP ${response.status}.`);
  return tickerListSchema
    .parse(await response.json())
    .results.filter(
      (item) =>
        item.isActive &&
        item.subType === assetType &&
        item.assetType === (assetType === "stock" ? "stock" : "fund") &&
        /^[A-Z]{4}\d{1,2}$/.test(item.symbol) &&
        item.symbol.includes(query),
    )
    .map((item) => ({ ticker: item.symbol, name: item.name, assetType, maturityDate: null }));
}

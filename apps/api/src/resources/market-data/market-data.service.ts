import { eq } from "drizzle-orm";
import { database } from "../../db/client.js";
import { importRuns } from "../../db/schema.js";
import { findSecurity, securities } from "@carteira/contracts/catalog";
import { importCvm } from "./providers/cvm.js";
import { fetchBrapiQuote, searchBrapiTickers } from "./providers/brapi.js";
import {
  resolveBolsaiIdentity,
  fetchBolsaiIndicators,
  bolsaiRemainingQuota,
} from "./providers/bolsai.js";
import {
  getMarketWorkspace,
  getCompanyWorkspace,
  persistMarketData,
} from "./market-data.repository.js";
import type { MarketData, Security } from "@carteira/contracts/market-data";
import { mergeFinancials } from "./merge-financials.js";
import { cvmProfile } from "./providers/cvm-profiles.js";
import { netCapital } from "@carteira/valuation/resolve-input";
const updates = new Map<string, Promise<MarketData>>();
const companyImports = new Map<number, ReturnType<typeof importCvm>>();
export function emptyMarketData(security: string | Security): MarketData {
  return {
    security: typeof security === "string" ? findSecurity(security) : security,
    profits: [],
    capital: { issued: null, treasury: null },
    indicators: [],
    quote: null,
    issues: [],
    updatedAt: null,
    coverage: {
      firstYear: Number(process.env.CVM_FIRST_YEAR ?? 2021),
      lastYear: new Date().getUTCFullYear(),
    },
  };
}
async function initialMarket(ticker: string) {
  const previous = await getMarketWorkspace(ticker);
  if (previous) return previous;
  const security =
    securities.find((item) => item.ticker === ticker) ??
    (await searchBrapiTickers(ticker)).find((item) => item.ticker === ticker);
  if (!security) throw new Error("Ticker não encontrado entre as ações disponíveis.");
  const market = emptyMarketData(security);
  await persistMarketData(security, market);
  return market;
}
async function refresh(ticker: string, force: boolean, quotesOnly: boolean): Promise<MarketData> {
  const market = structuredClone(await initialMarket(ticker));
  const issues: string[] = [];
  const financialsDue =
    !quotesOnly &&
    (force || !market.checkedAt || Date.now() - Date.parse(market.checkedAt) >= 86400000);
  let imported: Awaited<ReturnType<typeof importCvm>> | undefined;
  let runId: string | undefined;
  const quoteTask = (async () => {
    const lastQuoteCheck = market.quoteCheckedAt ?? market.quote?.fetchedAt;
    if (!force && lastQuoteCheck && Date.now() - Date.parse(lastQuoteCheck) < 1800000) return;
    market.quoteCheckedAt = new Date().toISOString();
    try {
      market.quote = await fetchBrapiQuote(ticker);
    } catch (error) {
      issues.push(error instanceof Error ? error.message : "Cotação: falha na consulta.");
    }
    await persistMarketData(market.security, { ...market, refreshStatus: "running" });
  })();
  try {
    if (financialsDue) {
      if (market.security.cvmCode === null || !market.security.cnpj) {
        try {
          market.security = await resolveBolsaiIdentity(market.security);
        } catch (error) {
          issues.push(error instanceof Error ? error.message : "Bolsai: identidade indisponível.");
        }
      }
      if (market.security.cvmCode !== null && market.security.cnpj) {
        await persistMarketData(market.security, market);
        const shared = await getCompanyWorkspace(market.security.cvmCode);
        if (!force && shared?.checkedAt && Date.now() - Date.parse(shared.checkedAt) < 86400000) {
          market.profits = shared.profits;
          market.capital = shared.capital;
          market.indicators = shared.indicators;
          market.coverage = shared.coverage;
          market.updatedAt = shared.updatedAt;
          issues.push(...shared.issues.filter((issue) => !issue.startsWith("Cotação:")));
        } else {
          const [run] = await database
            .insert(importRuns)
            .values({
              cvmCode: market.security.cvmCode,
              status: "running",
              details: ["Importando demonstrações anuais CVM e indicadores Bolsai."],
            })
            .returning();
          runId = run.id;
          let task = companyImports.get(market.security.cvmCode);
          if (!task) {
            task = importCvm(market.security, force);
            companyImports.set(market.security.cvmCode, task);
          }
          try {
            imported = await task;
          } finally {
            companyImports.delete(market.security.cvmCode);
          }
          const merged = mergeFinancials(market, imported);
          market.profits = merged.profits;
          market.capital =
            cvmProfile(market.security).capitalUnitVerified ||
            merged.capital.issued?.source.startsWith("CVM · FRE")
              ? merged.capital
              : { issued: null, treasury: null };
          market.capital.net = netCapital({ ...market.capital, net: null });
          market.coverage = { firstYear: imported.firstYear, lastYear: imported.lastYear };
          issues.push(...imported.issues);
          const year = market.profits.at(-1)?.year ?? new Date().getUTCFullYear() - 1;
          try {
            const incoming = await fetchBolsaiIndicators(ticker, market.security.cvmCode, year);
            const previous = market.indicators.find((item) => item.year === year);
            market.indicators = [
              ...market.indicators.filter((item) => item.year !== year),
              {
                year,
                roe: incoming.roe ?? previous?.roe ?? null,
                payout: incoming.payout ?? previous?.payout ?? null,
              },
            ];
          } catch (error) {
            issues.push(
              error instanceof Error ? error.message : "Bolsai: indicadores indisponíveis.",
            );
          }
          if (market.profits.length) market.updatedAt = new Date().toISOString();
        }
      } else
        issues.push(
          "CVM: identidade oficial pendente; informe lucro e ações com fonte para analisar.",
        );
      market.checkedAt = new Date().toISOString();
    } else issues.push(...market.issues.filter((issue) => !issue.startsWith("Cotação:")));
    if (!market.profits.length) issues.push("CVM: lucro anual consolidado total pendente.");
    if (!market.capital.net)
      issues.push(
        "Capital: informe ações excluindo tesouraria com fonte e data; capital líquido não reconciliado.",
      );
    if (market.capital.net)
      issues.push(
        `Capital em ${market.capital.net.period}; confira alterações de capital e recompras posteriores antes de analisar.`,
      );
  } catch (error) {
    issues.push(error instanceof Error ? error.message : "CVM: falha na atualização.");
  }
  await quoteTask;
  if (financialsDue) market.checkedAt = new Date().toISOString();
  market.issues = [...new Set(issues)];
  market.refreshStatus = issues.length ? "partial" : "complete";
  await persistMarketData(market.security, market, imported);
  if (runId)
    await database
      .update(importRuns)
      .set({
        status: market.refreshStatus,
        details: [
          ...market.issues,
          ...(bolsaiRemainingQuota() === null
            ? []
            : [
                `Bolsai: ${bolsaiRemainingQuota()} consultas restantes no cabeçalho da última resposta.`,
              ]),
        ],
        finishedAt: new Date(),
      })
      .where(eq(importRuns.id, runId));
  return market;
}
export async function loadMarketData(
  ticker: string,
  options: { force?: boolean; quotesOnly?: boolean; background?: boolean } = {},
) {
  const current = options.background ? await initialMarket(ticker) : null;
  let task = updates.get(ticker);
  if (!task) {
    const lastQuoteCheck = current?.quoteCheckedAt ?? current?.quote?.fetchedAt;
    const due =
      options.force ||
      !current?.checkedAt ||
      Date.now() - Date.parse(current.checkedAt) >= 86400000 ||
      !lastQuoteCheck ||
      Date.now() - Date.parse(lastQuoteCheck) >= 1800000;
    if (current && !due)
      return {
        ...current,
        refreshStatus:
          current.refreshStatus === "running" ? ("partial" as const) : current.refreshStatus,
      };
    task = refresh(ticker, options.force ?? false, options.quotesOnly ?? false);
    updates.set(ticker, task);
    void task.catch(() => undefined).finally(() => updates.delete(ticker));
  }
  if (current) return { ...current, refreshStatus: "running" as const };
  return task;
}

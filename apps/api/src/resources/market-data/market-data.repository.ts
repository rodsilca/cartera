import { createHash } from "node:crypto";
import { eq, and, isNull } from "drizzle-orm";
import { database } from "../../db/client.js";
import {
  companies,
  securities as securitiesTable,
  financialObservations,
  marketWorkspaces,
  quotes,
  importRuns,
} from "../../db/schema.js";
import { securities } from "@carteira/contracts/catalog";
import type { MarketData, Security } from "@carteira/contracts/market-data";
import type { CvmImport } from "./providers/cvm.js";

export async function seedCatalog() {
  for (const security of securities) {
    await database
      .insert(companies)
      .values({ cvmCode: security.cvmCode!, name: security.companyName, cnpj: security.cnpj! })
      .onConflictDoNothing();
    await database
      .insert(securitiesTable)
      .values({
        ticker: security.ticker,
        cvmCode: security.cvmCode,
        shareClass: security.shareClass,
      })
      .onConflictDoUpdate({
        target: securitiesTable.ticker,
        set: { cvmCode: security.cvmCode, shareClass: security.shareClass },
      });
  }
}

export async function getMarketWorkspace(ticker: string) {
  return (
    (
      await database
        .select()
        .from(marketWorkspaces)
        .where(eq(marketWorkspaces.ticker, ticker))
        .limit(1)
    )[0]?.data ?? null
  );
}

export async function persistMarketData(
  security: Security,
  market: MarketData,
  imported?: CvmImport,
) {
  await database.transaction(async (transaction) => {
    if (security.cvmCode !== null && security.cnpj) {
      await transaction
        .insert(companies)
        .values({ cvmCode: security.cvmCode, name: security.companyName, cnpj: security.cnpj })
        .onConflictDoNothing();
    }
    await transaction
      .insert(securitiesTable)
      .values({
        ticker: security.ticker,
        cvmCode: security.cvmCode,
        shareClass: security.shareClass,
      })
      .onConflictDoUpdate({
        target: securitiesTable.ticker,
        set: { cvmCode: security.cvmCode, shareClass: security.shareClass },
      });
    if (imported) {
      for (const { kind, observation } of imported.observations) {
        const fingerprint = createHash("sha256")
          .update(
            JSON.stringify({
              cvmCode: security.cvmCode,
              kind,
              period: observation.period,
              version: observation.version,
              value: observation.value,
              url: observation.url,
            }),
          )
          .digest("hex");
        await transaction
          .insert(financialObservations)
          .values({
            cvmCode: security.cvmCode!,
            kind,
            period: observation.period,
            version: observation.version,
            value: observation.value,
            observation,
            fingerprint,
          })
          .onConflictDoNothing();
      }
    }
    if (market.quote) {
      const previous = await getMarketWorkspace(security.ticker);
      if (
        previous?.quote?.period !== market.quote.period ||
        previous?.quote?.value !== market.quote.value
      )
        await transaction.insert(quotes).values({
          ticker: security.ticker,
          price: market.quote.value,
          observation: market.quote,
        });
    }
    await transaction
      .insert(marketWorkspaces)
      .values({ ticker: security.ticker, data: market })
      .onConflictDoUpdate({
        target: marketWorkspaces.ticker,
        set: { data: market, updatedAt: new Date() },
      });
  });
}

export async function listLocalSecurities() {
  const rows = await database.select().from(marketWorkspaces).orderBy(marketWorkspaces.ticker);
  return rows.map((row) => row.data.security);
}

export async function getCompanyWorkspace(cvmCode: number) {
  const tickers = await database
    .select()
    .from(securitiesTable)
    .where(eq(securitiesTable.cvmCode, cvmCode));
  const markets = await Promise.all(tickers.map((ticker) => getMarketWorkspace(ticker.ticker)));
  return (
    markets
      .filter((market): market is MarketData => !!market?.checkedAt)
      .sort((a, b) => b.checkedAt!.localeCompare(a.checkedAt!))[0] ?? null
  );
}

export async function recoverImportRuns() {
  await database
    .update(importRuns)
    .set({
      status: "interrupted",
      finishedAt: new Date(),
      details: ["Coleta interrompida pelo reinício da API; nova tentativa disponível."],
    })
    .where(and(eq(importRuns.status, "running"), isNull(importRuns.finishedAt)));
}

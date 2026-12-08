import { desc, eq } from "drizzle-orm";
import { database } from "../../db/client.js";
import { analyses } from "../../db/schema.js";
import type { AnalysisSnapshot } from "@carteira/contracts/analyses";
import type { ValuationResult } from "@carteira/contracts/valuation";

export async function listAnalyses() {
  return database
    .select({
      id: analyses.id,
      name: analyses.name,
      ticker: analyses.ticker,
      modelVersion: analyses.modelVersion,
      createdAt: analyses.createdAt,
      result: analyses.result,
    })
    .from(analyses)
    .orderBy(desc(analyses.createdAt));
}

export async function findAnalysis(id: string) {
  return (await database.select().from(analyses).where(eq(analyses.id, id)).limit(1))[0] ?? null;
}

export async function insertAnalysis(
  name: string,
  snapshot: AnalysisSnapshot,
  result: ValuationResult,
  modelVersion: string,
) {
  const [saved] = await database
    .insert(analyses)
    .values({
      name,
      ticker: snapshot.market.security.ticker,
      snapshot,
      result,
      modelVersion,
    })
    .returning();
  return saved;
}

import { getMarketWorkspace } from "../market-data/market-data.repository.js";
import { insertAnalysis } from "./analyses.repository.js";
import type { AnalysisSnapshot } from "@carteira/contracts/analyses";
import {
  calculateSnapshot,
  canSaveSnapshot,
  snapshotModelVersion,
} from "@carteira/valuation/snapshot-model";
export { listAnalyses, findAnalysis } from "./analyses.repository.js";
export async function saveAnalysis(name: string, snapshot: AnalysisSnapshot) {
  const workspace = await getMarketWorkspace(snapshot.market.security.ticker);
  const identity = snapshot.market.security;
  if (
    !workspace ||
    identity.shareClass !== workspace.security.shareClass ||
    (identity.cvmCode !== null && identity.cvmCode !== workspace.security.cvmCode) ||
    (identity.cnpj !== null && identity.cnpj !== workspace.security.cnpj)
  )
    throw new Error("Identidade da ação não confere com o cadastro local.");
  const result = calculateSnapshot(snapshot);
  if (!canSaveSnapshot(snapshot))
    throw new Error("Complete as entradas do cenário antes de salvar.");
  return insertAnalysis(name, snapshot, result, snapshotModelVersion(snapshot));
}

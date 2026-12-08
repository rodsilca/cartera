import type { Security } from "@carteira/contracts/market-data";

const issuerProfiles: Record<number, { profitAccount: string; capitalUnitVerified: boolean }> = {
  5410: { profitAccount: "3.11", capitalUnitVerified: true },
  906: { profitAccount: "3.11", capitalUnitVerified: true },
  9512: { profitAccount: "3.11", capitalUnitVerified: true },
  4170: { profitAccount: "3.11", capitalUnitVerified: false },
  19348: { profitAccount: "3.09", capitalUnitVerified: false },
};

export function cvmProfile(security: Security) {
  const profile = issuerProfiles[security.cvmCode ?? -1];
  return profile ?? { profitAccount: null, capitalUnitVerified: false };
}

export const capitalUnitIssue =
  "Capital: unidade das quantidades deste emissor não reconciliada no CSV da CVM. Informe ações excluindo tesouraria com fonte e data; valores brutos não são usados como ações.";

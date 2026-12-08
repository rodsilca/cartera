import type { Security } from "./market-data.js";

const issuers = [
  {
    companyName: "Banco Bradesco",
    cvmCode: 906,
    cnpj: "60.746.948/0001-12",
    securities: [
      ["BBDC3", "ON"],
      ["BBDC4", "PN"],
    ],
  },
  {
    companyName: "Petrobras",
    cvmCode: 9512,
    cnpj: "33.000.167/0001-01",
    securities: [
      ["PETR3", "ON"],
      ["PETR4", "PN"],
    ],
  },
  { companyName: "Vale", cvmCode: 4170, cnpj: "33.592.510/0001-54", securities: [["VALE3", "ON"]] },
  {
    companyName: "Itaú Unibanco",
    cvmCode: 19348,
    cnpj: "60.872.504/0001-23",
    securities: [
      ["ITUB3", "ON"],
      ["ITUB4", "PN"],
    ],
  },
] as const;

export const securities: (Security & { cvmCode: number; cnpj: string })[] = issuers.flatMap(
  ({ securities: listings, ...company }) =>
    listings.map(([ticker, shareClass]) => ({ ...company, ticker, shareClass })),
);

export function findSecurity(ticker: string) {
  const security = securities.find((item) => item.ticker === ticker.toUpperCase());
  if (!security)
    throw new Error("Ação fora do catálogo integrado. Consulte a cobertura em Fontes e dados.");
  return { ...security };
}

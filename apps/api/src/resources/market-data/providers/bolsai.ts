import { z } from "zod";
import { decimal } from "@carteira/valuation/decimal";
import type { AnnualIndicators, Observation, Security } from "@carteira/contracts/market-data";
import type { PortfolioAsset } from "@carteira/contracts/portfolio";

const inFlight = new Map<string, Promise<unknown>>();
let blockedUntil = 0;
let remainingQuota: number | null = null;

export function bolsaiRemainingQuota() {
  return remainingQuota;
}

async function request(path: string): Promise<unknown> {
  const key = process.env.BOLSAI_API_KEY?.trim();
  if (!key) throw new Error("Bolsai: configure BOLSAI_API_KEY para identidade e indicadores.");
  if (Date.now() < blockedUntil)
    throw new Error(
      "Bolsai: consultas suspensas após erro de autenticação ou limite; tente mais tarde.",
    );
  const pending = inFlight.get(path);
  if (pending) return pending;
  const query = (async () => {
    const response = await fetch(`https://api.usebolsai.com/api/v1${path}`, {
      headers: { "X-API-Key": key },
      signal: AbortSignal.timeout(15000),
      redirect: "error",
    });
    if ([401, 403, 429].includes(response.status)) {
      blockedUntil =
        response.status === 429 ? new Date().setUTCHours(24, 0, 0, 0) : Date.now() + 5 * 60 * 1000;
      throw new Error(
        `Bolsai: HTTP ${response.status}. Verifique a chave, plano ou limite diário; dados anteriores preservados.`,
      );
    }
    if (!response.ok)
      throw new Error(`Bolsai: HTTP ${response.status}; dados anteriores preservados.`);
    const quota = response.headers.get("x-ratelimit-remaining");
    if (quota !== null && /^\d+$/.test(quota)) remainingQuota = Number(quota);
    return response.json();
  })();
  inFlight.set(path, query);
  try {
    return await query;
  } finally {
    inFlight.delete(path);
  }
}

export async function resolveBolsaiIdentity(security: Security): Promise<Security> {
  const body = z
    .object({
      queried_ticker: z.string(),
      cvm_code: z.string().regex(/^\d+$/),
      cnpj: z.string(),
      tickers: z.array(z.string()),
    })
    .parse(await request(`/companies/${security.ticker}`));
  if (
    body.queried_ticker !== security.ticker ||
    !body.tickers.includes(security.ticker) ||
    !/^\d{2}\.\d{3}\.\d{3}\/\d{4}-\d{2}$/.test(body.cnpj) ||
    Number(body.cvm_code) <= 0
  )
    throw new Error("Bolsai: identidade divergente; vínculo rejeitado.");
  if (
    (security.cvmCode !== null && security.cvmCode !== Number(body.cvm_code)) ||
    (security.cnpj && security.cnpj !== body.cnpj)
  )
    throw new Error("Bolsai: identidade conflita com o cadastro local; vínculo preservado.");
  return { ...security, cvmCode: Number(body.cvm_code), cnpj: body.cnpj };
}

export async function fetchBolsaiIndicators(
  ticker: string,
  cvmCode: number,
  year: number,
): Promise<AnnualIndicators> {
  const path = `/fundamentals/${ticker}?reference_date=${year}-12-31`;
  const body = z
    .object({
      ticker: z.string(),
      cvm_code: z.string(),
      reference_date: z.string(),
      roe: z.number().finite().nullable(),
      dividend_payout: z.number().finite().nullable(),
    })
    .parse(await request(path));
  if (
    body.ticker !== ticker ||
    Number(body.cvm_code) !== cvmCode ||
    body.reference_date !== `${year}-12-31`
  )
    throw new Error(
      `Bolsai: ticker, empresa ou exercício divergente para ${year}; indicadores rejeitados.`,
    );
  const make = (value: number | null, criterion: string): Observation | null =>
    value === null
      ? null
      : {
          value: decimal(String(value)).div(100).toFixed(),
          source: "Bolsai",
          url: `https://api.usebolsai.com/api/v1${path}`,
          period: String(year),
          fetchedAt: new Date().toISOString(),
          version: `bolsai-${body.reference_date}`,
          unit: "ratio",
          criterion,
        };
  return {
    year,
    roe: make(
      body.roe,
      "ROE calculado pelo provedor a partir da DFP/ITR de referência; premissa editável, sem média aplicada pelo sistema.",
    ),
    payout: make(
      body.dividend_payout,
      "Proventos (dividendos + JCP) por ação com data-ex nos últimos 12 meses / LPA, calculado pela Bolsai. Pode diferir do payout do RI; premissa editável.",
    ),
  };
}

export async function fetchBolsaiTreasury(): Promise<
  (PortfolioAsset & { quote: Observation | null })[]
> {
  const dateSchema = z.iso.date();
  const body = z
    .object({
      reference_date: dateSchema,
      bonds: z.array(
        z.object({
          slug: z.string().regex(/^[a-z]+(?:-[a-z]+)*-\d{4}-\d{2}-\d{2}$/),
          bond_type: z.string().min(1),
          maturity_date: dateSchema,
          sell_price: z.number().positive().finite().nullable(),
        }),
      ),
    })
    .parse(await request("/tesouro/"));
  if (body.reference_date > new Date().toISOString().slice(0, 10))
    throw new Error("Tesouro: data futura rejeitada.");
  return body.bonds.map((bond) => {
    if (!bond.slug.endsWith(bond.maturity_date))
      throw new Error("Tesouro: identificação e vencimento divergentes.");
    return {
      ticker: bond.slug,
      assetType: "treasury",
      name: `${bond.bond_type} · ${bond.maturity_date.split("-").reverse().join("/")}`,
      maturityDate: bond.maturity_date,
      quote:
        bond.sell_price === null
          ? null
          : {
              value: decimal(String(bond.sell_price)).toFixed(),
              source: "Bolsai · Tesouro Direto",
              url: "https://api.usebolsai.com/api/v1/tesouro/",
              period: body.reference_date,
              fetchedAt: new Date().toISOString(),
              version: "treasury-sell-v1",
              criterion:
                "Preço unitário de venda/resgate do investidor, publicado diariamente. Não é saldo líquido de impostos ou taxas.",
              unit: "BRL",
            },
    };
  });
}

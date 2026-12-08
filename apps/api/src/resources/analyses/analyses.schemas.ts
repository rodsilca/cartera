import { z } from "zod";
import { decimal } from "@carteira/valuation/decimal";
import { securities } from "@carteira/contracts/catalog";
import { adjustableFields } from "@carteira/contracts/market-data";
import { effectiveObservation } from "@carteira/valuation/resolve-input";

import {
  decimalString,
  observationSchema,
  adjustmentSchema,
  adjustmentsSchema,
  tickerSchema,
} from "../schemas.js";
const nullableDecimal = decimalString.nullable();
export const snapshotSchema = z
  .object({
    calculationMode: z.literal("spreadsheet").optional(),
    shareBasis: z.literal("net").optional(),
    market: z.object({
      security: z.object({
        ticker: tickerSchema,
        companyName: z.string(),
        cvmCode: z.number().int().nullable(),
        cnpj: z.string().nullable(),
        shareClass: z.string(),
      }),
      profits: z
        .array(z.object({ year: z.number().int().min(2010).max(2200), profit: observationSchema }))
        .max(200),
      capital: z.object({
        issued: observationSchema.nullable(),
        treasury: observationSchema.nullable(),
        net: observationSchema.nullable().optional(),
      }),
      indicators: z.array(
        z.object({
          year: z.number().int(),
          payout: observationSchema.nullable(),
          roe: observationSchema.nullable(),
        }),
      ),
      quote: observationSchema.nullable(),
      issues: z.array(z.string()),
      updatedAt: z.iso.datetime().nullable(),
      quoteCheckedAt: z.iso.datetime().nullable().optional(),
      checkedAt: z.iso.datetime().nullable().optional(),
      refreshStatus: z.enum(["running", "complete", "partial"]).optional(),
      coverage: z.object({ firstYear: z.number().int(), lastYear: z.number().int() }),
    }),
    baseYear: z.number().int().min(2010).max(2200),
    adjustments: adjustmentsSchema,
    historyAdjustments: z.record(z.string().regex(/^\d{4}$/), adjustmentSchema).optional(),
    projections: z
      .array(z.object({ profit: nullableDecimal, growth: nullableDecimal }))
      .length(3)
      .optional(),
    assumptions: z.object({
      discountRate: nullableDecimal,
      perpetualGrowth: nullableDecimal,
      growthOverride: nullableDecimal,
      safetyMargin: nullableDecimal,
    }),
  })
  .superRefine((snapshot, context) => {
    const company = securities.find((item) => item.ticker === snapshot.market.security.ticker);
    if (
      company &&
      (company.cvmCode !== snapshot.market.security.cvmCode ||
        company.cnpj !== snapshot.market.security.cnpj ||
        company.shareClass !== snapshot.market.security.shareClass)
    )
      context.addIssue({
        code: "custom",
        message: "Identidade da empresa não confere com o catálogo.",
      });
    for (const field of adjustableFields) {
      const observation = effectiveObservation(snapshot, field);
      const expectedUnit =
        field === "payout" || field === "roe"
          ? "ratio"
          : field === "issued" || field === "treasury" || field === "net"
            ? "shares"
            : "BRL";
      if (observation && observation.unit !== expectedUnit)
        context.addIssue({
          code: "custom",
          message: `${field}: unidade incompatível com o cálculo.`,
        });
    }
    for (const annual of snapshot.market.profits) {
      if (annual.profit.period !== String(annual.year) || annual.profit.unit !== "BRL")
        context.addIssue({
          code: "custom",
          message: "Histórico: período ou unidade incompatível.",
        });
    }
    for (const [year, observation] of Object.entries(snapshot.historyAdjustments ?? {})) {
      if (observation.period !== year || observation.unit !== "BRL")
        context.addIssue({
          code: "custom",
          message: "Lucro histórico manual: exercício ou unidade inválidos.",
        });
    }
    for (const annual of snapshot.market.indicators) {
      for (const indicator of [annual.payout, annual.roe]) {
        if (indicator && (indicator.period !== String(annual.year) || indicator.unit !== "ratio"))
          context.addIssue({
            code: "custom",
            message: "Indicador: informe o percentual do mesmo exercício anual.",
          });
      }
    }
    for (const field of ["profit", "payout", "roe"] as const) {
      const value = snapshot.adjustments[field];
      if (value && value.period !== String(snapshot.baseYear))
        context.addIssue({
          code: "custom",
          message: `${field}: o período manual deve ser o exercício-base.`,
        });
    }
    for (const field of ["issued", "treasury", "net"] as const) {
      const value = snapshot.adjustments[field];
      if (value && !/^\d{4}-\d{2}-\d{2}$/.test(value.period))
        context.addIssue({
          code: "custom",
          message: "Ações: informe uma data de referência AAAA-MM-DD.",
        });
    }
    if (
      snapshot.adjustments.quote &&
      !z.iso.datetime().safeParse(snapshot.adjustments.quote.period).success
    )
      context.addIssue({ code: "custom", message: "Cotação manual: informe data e horário." });
  });

export const createAnalysisSchema = z.object({
  name: z.string().trim().min(2).max(100),
  snapshot: snapshotSchema,
});

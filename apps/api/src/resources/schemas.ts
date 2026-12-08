import { z } from "zod";

import { decimal } from "@carteira/valuation/decimal";

export const decimalString = z

  .string()

  .min(1)

  .max(80)

  .refine((value) => {
    try {
      return /^-?\d+(\.\d+)?$/.test(value) && decimal(value).abs().lt("1e35");
    } catch {
      return false;
    }
  }, "Informe um decimal finito com ponto, sem separadores de milhar.");

const sourceUrl = z

  .string()

  .max(2000)

  .refine((value) => {
    try {
      return ["http:", "https:"].includes(new URL(value).protocol);
    } catch {
      return false;
    }
  }, "Informe uma URL http ou https da fonte.");

export const observationSchema = z.object({
  value: decimalString,

  source: z.string().min(2).max(200),

  url: sourceUrl,

  period: z.string().min(4).max(50),

  fetchedAt: z.iso.datetime(),

  version: z.string().min(1).max(200),

  criterion: z.string().min(3).max(1500),

  unit: z.enum(["BRL", "shares", "ratio"]),

  revised: z.boolean().optional(),
});

export const adjustmentSchema = observationSchema.extend({
  original: observationSchema.nullable(),
});

export const adjustmentsSchema = z.object({
  profit: adjustmentSchema.optional(),

  payout: adjustmentSchema.optional(),

  roe: adjustmentSchema.optional(),

  issued: adjustmentSchema.optional(),

  treasury: adjustmentSchema.optional(),
  net: adjustmentSchema.optional(),

  quote: adjustmentSchema.optional(),
});

export const tickerSchema = z
  .string()
  .regex(/^[A-Z]{4}[3-8]$/, "Informe um ticker de ação brasileira válido.");

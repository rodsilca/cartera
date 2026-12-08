import { z } from "zod";
import { decimal } from "@carteira/valuation/decimal";
import { assetTypes } from "@carteira/contracts/portfolio";
import { decimalString } from "../schemas.js";
export const portfolioAssetCodeSchema = z
  .string()
  .min(5)
  .max(100)
  .regex(/^[A-Za-z0-9-]+$/);
export const assetTypeSchema = z.enum(assetTypes);
export const amount = decimalString.refine(
  (value) =>
    decimalString.safeParse(value).success &&
    decimal(value).gte(0) &&
    decimal(value).lt("1e24") &&
    decimal(value).decimalPlaces() <= 16,
  "Informe um valor não negativo com até 16 casas decimais.",
);
export const positionSchema = z
  .object({
    initialBalance: z.boolean().optional(),
    openingDate: z.iso
      .date()
      .refine(
        (value) =>
          value <=
          new Intl.DateTimeFormat("en-CA", { timeZone: "America/Manaus" }).format(new Date()),
        "A data inicial não pode ser futura.",
      )
      .optional(),
    ticker: portfolioAssetCodeSchema.optional(),
    assetType: assetTypeSchema.default("stock"),
    quantity: decimalString.optional(),
    averagePrice: amount,
    name: z.string().trim().min(2).max(160).optional(),
    maturityDate: z.iso.date().nullable().optional(),
    currentValue: amount.nullable().optional(),
    balanceDate: z.iso.date().optional(),
  })
  .superRefine((input, context) => {
    const issue = (path: string, message: string) =>
      context.addIssue({ code: "custom", path: [path], message });
    if (input.assetType === "fixed_income") {
      if (!input.name) issue("name", "Informe o nome do investimento.");
      if (input.ticker && !/^RF-[a-f0-9-]{36}$/.test(input.ticker))
        issue("ticker", "Identificação de renda fixa inválida.");
      if (input.currentValue != null && !input.balanceDate)
        issue("balanceDate", "Informe a data do saldo.");
      if (input.balanceDate && input.balanceDate > new Date().toISOString().slice(0, 10))
        issue("balanceDate", "A data do saldo não pode ser futura.");
      if (input.quantity !== undefined && input.quantity !== "1")
        issue("quantity", "Renda fixa usa o valor aplicado total.");
      return;
    }
    if (!input.ticker) issue("ticker", "Selecione um ativo da busca.");
    if (input.assetType === "treasury") {
      if (!input.ticker || !/^[a-z]+(?:-[a-z]+)*-\d{4}-\d{2}-\d{2}$/.test(input.ticker))
        issue("ticker", "Selecione um título do Tesouro.");
    } else if (!input.ticker || !/^[A-Z]{4}\d{1,2}$/.test(input.ticker))
      issue("ticker", "Ticker inválido.");
    if (
      !input.quantity ||
      !decimalString.safeParse(input.quantity).success ||
      (input.initialBalance ? decimal(input.quantity).lt(0) : !decimal(input.quantity).gt(0)) ||
      decimal(input.quantity).gte("1e29") ||
      (input.assetType === "treasury"
        ? decimal(input.quantity).decimalPlaces() > 2
        : !decimal(input.quantity).isInteger())
    )
      issue(
        "quantity",
        input.assetType === "treasury"
          ? "Informe quantidade positiva com até duas casas decimais."
          : "Quantidade deve ser inteira e positiva.",
      );
    if (
      input.currentValue !== undefined ||
      input.balanceDate !== undefined ||
      input.name !== undefined ||
      input.maturityDate !== undefined
    )
      issue("assetType", "Nome, vencimento e preço dos ativos automáticos vêm do provedor.");
  });
export type PositionRequest = z.infer<typeof positionSchema>;
export function portfolioToday() {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "America/Manaus" }).format(new Date());
}
export const entryDate = z.iso
  .date()
  .refine((value) => value <= portfolioToday(), "A data não pode ser futura.");
export const entrySchema = z
  .object({
    id: z.uuid().optional(),
    ticker: portfolioAssetCodeSchema.optional(),
    assetType: assetTypeSchema,
    name: z.string().trim().min(2).max(160).optional(),
    maturityDate: z.iso.date().nullable().optional(),
    side: z.enum(["buy", "sell"]),
    date: entryDate,
    quantity: decimalString,
    price: amount,
    costs: amount.default("0"),
    referenceBalance: amount.nullable().optional(),
  })
  .superRefine((input, context) => {
    if (
      ![
        input.price,
        input.costs,
        ...(input.referenceBalance == null ? [] : [input.referenceBalance]),
      ].every((value) => amount.safeParse(value).success)
    )
      return;
    const quantity = decimalString.safeParse(input.quantity).success
      ? decimal(input.quantity)
      : null;
    if (
      !quantity ||
      !quantity.gt(0) ||
      quantity.gte("1e29") ||
      (input.assetType === "treasury" ? quantity.decimalPlaces() > 2 : !quantity.isInteger()) ||
      (input.assetType === "fixed_income" && !quantity.eq(1))
    )
      context.addIssue({
        code: "custom",
        path: ["quantity"],
        message: "Quantidade inválida para o tipo de ativo.",
      });
    if (input.side === "sell" && decimal(input.costs).gt(decimal(input.price).times(quantity ?? 0)))
      context.addIssue({
        code: "custom",
        path: ["costs"],
        message: "Os custos não podem exceder o valor da venda.",
      });
    if (
      input.assetType === "fixed_income" &&
      input.side === "sell" &&
      (!input.referenceBalance || !decimal(input.referenceBalance).gt(0))
    )
      context.addIssue({
        code: "custom",
        path: ["referenceBalance"],
        message: "Informe o saldo anterior ao resgate.",
      });
  });

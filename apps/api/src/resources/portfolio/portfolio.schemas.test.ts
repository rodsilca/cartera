import { expect, it } from "vitest";
import { positionSchema } from "./portfolio.schemas.js";

it("preserva o contrato antigo e aceita frações apenas no Tesouro", () => {
  expect(
    positionSchema.parse({ ticker: "BBDC3", quantity: "10", averagePrice: "12" }).assetType,
  ).toBe("stock");
  expect(
    positionSchema.safeParse({
      ticker: "ipca-2035-05-15",
      assetType: "treasury",
      quantity: "0.25",
      averagePrice: "2700",
    }).success,
  ).toBe(true);
  for (const quantity of ["0", "-1", "0.001", "NaN", "abc", "1e20"])
    expect(
      positionSchema.safeParse({
        ticker: "ipca-2035-05-15",
        assetType: "treasury",
        quantity,
        averagePrice: "2700",
      }).success,
    ).toBe(false);
  for (const assetType of ["stock", "fii", "etf"])
    expect(
      positionSchema.safeParse({
        ticker: "ABCD11",
        assetType,
        quantity: "0.25",
        averagePrice: "10",
      }).success,
    ).toBe(false);
});

it("rejeita valores monetários inválidos sem lançar erro fora da validação", () => {
  for (const averagePrice of ["abc", "NaN", "-1", "1e20"])
    expect(positionSchema.safeParse({ ticker: "BBDC3", quantity: "1", averagePrice }).success).toBe(
      false,
    );
});

it("aceita saldo manual ausente ou zero e exige uma data válida quando informado", () => {
  const input = { assetType: "fixed_income", name: "CDB · Fixture de teste", averagePrice: "1000" };
  expect(positionSchema.safeParse(input).success).toBe(true);
  expect(
    positionSchema.safeParse({ ...input, currentValue: "0", balanceDate: "2025-01-01" }).success,
  ).toBe(true);
  expect(positionSchema.safeParse({ ...input, currentValue: "1100" }).success).toBe(false);
  expect(
    positionSchema.safeParse({ ...input, currentValue: "1100", balanceDate: "2099-01-01" }).success,
  ).toBe(false);
  expect(positionSchema.safeParse({ ...input, name: "" }).success).toBe(false);
});

it("rejeita metadados manuais para ativos de API e códigos arbitrários", () => {
  expect(
    positionSchema.safeParse({
      ticker: "HGLG11",
      assetType: "fii",
      quantity: "1",
      averagePrice: "10",
      name: "Inventado",
    }).success,
  ).toBe(false);
  expect(
    positionSchema.safeParse({
      assetType: "fixed_income",
      ticker: "BBDC3",
      name: "CDB",
      averagePrice: "10",
    }).success,
  ).toBe(false);
});

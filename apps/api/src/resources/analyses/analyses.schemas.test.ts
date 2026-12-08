import { describe, it, expect } from "vitest";
import { referenceSnapshot } from "../../../../../tests/fixtures/reference-snapshot.js";
import { positionSchema } from "../portfolio/portfolio.schemas.js";
import { snapshotSchema } from "./analyses.schemas.js";

describe("Coerência das entradas salvas", () => {
  it("aceita a fixture anual identificada", () => {
    expect(snapshotSchema.safeParse(referenceSnapshot()).success).toBe(true);
  });
  it("rejeita unidade ou exercício incompatíveis no lucro", () => {
    const snapshot = referenceSnapshot();
    snapshot.market.profits[0].profit.unit = "ratio";
    expect(snapshotSchema.safeParse(snapshot).success).toBe(false);
    snapshot.market.profits[0].profit.unit = "BRL";
    snapshot.market.profits[0].profit.period = "2020";
    expect(snapshotSchema.safeParse(snapshot).success).toBe(false);
  });
  it("rejeita associação de classe ou empresa adulterada", () => {
    const snapshot = referenceSnapshot();
    snapshot.market.security.shareClass = "PN";
    expect(snapshotSchema.safeParse(snapshot).success).toBe(false);
  });
  it("não deixa o banco arredondar silenciosamente o preço médio", () => {
    expect(
      positionSchema.safeParse({
        ticker: "BBDC3",
        quantity: "100",
        averagePrice: "12.1234567890123456",
      }).success,
    ).toBe(true);
    expect(
      positionSchema.safeParse({
        ticker: "BBDC3",
        quantity: "100",
        averagePrice: "12.12345678901234567",
      }).success,
    ).toBe(false);
  });
});

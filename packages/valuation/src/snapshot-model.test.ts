import { expect, it } from "vitest";
import { referenceSnapshot } from "../../../tests/fixtures/reference-snapshot.js";
import { calculateSnapshot, canSaveSnapshot } from "./snapshot-model.js";
import { netCapital } from "./resolve-input.js";
import { snapshotModelVersion } from "./snapshot-model.js";

it("separa o denominador líquido das análises antigas e não subtrai tesouraria duas vezes", () => {
  const old = referenceSnapshot();
  old.calculationMode = "spreadsheet";
  old.assumptions = {
    discountRate: "0.2",
    perpetualGrowth: "0.03",
    growthOverride: "0.0488",
    safetyMargin: null,
  };
  const next = structuredClone(old);
  next.shareBasis = "net";
  expect(calculateSnapshot(old).shares).toBe("10592012028");
  expect(calculateSnapshot(next).shares).toBe("10577012028");
  expect(snapshotModelVersion(next)).toBe("spreadsheet-3y-net-v2");
  next.market.capital.net = netCapital(next.market.capital);
  expect(calculateSnapshot(next).shares).toBe("10577012028");
  next.adjustments.net = {
    ...next.market.capital.net!,
    value: "1000",
    original: next.market.capital.net!,
  };
  expect(calculateSnapshot(next).shares).toBe("1000");
  expect(calculateSnapshot(old).shares).toBe("10592012028");
});

it("não calcula ações líquidas com tesouraria ausente, data ou unidade incompatível", () => {
  const snapshot = referenceSnapshot();
  const capital = snapshot.market.capital;
  expect(netCapital({ ...capital, treasury: null })).toBeNull();
  expect(
    netCapital({ ...capital, treasury: { ...capital.treasury!, period: "2024-12-31" } }),
  ).toBeNull();
  expect(netCapital({ ...capital, treasury: { ...capital.treasury!, unit: "BRL" } })).toBeNull();
  snapshot.calculationMode = "spreadsheet";
  snapshot.shareBasis = "net";
  snapshot.market.capital.treasury = null;
  expect(canSaveSnapshot(snapshot)).toBe(false);
});

it("reproduz o preço de R$ 17,0694653777 da planilha, sem tesouraria ou margem obrigatória", () => {
  const snapshot = referenceSnapshot();
  snapshot.calculationMode = "spreadsheet";
  snapshot.assumptions = {
    discountRate: "0.2",
    perpetualGrowth: "0.03",
    growthOverride: "0.0488",
    safetyMargin: null,
  };
  const result = calculateSnapshot(snapshot);
  expect(Number(result.pricePerShare)).toBeCloseTo(17.0694653777, 9);
  expect(result.shares).toBe("10592012028");
  expect(Number(result.indicator)).toBeCloseTo(0.0491793597014, 10);
  expect(canSaveSnapshot(snapshot)).toBe(true);
});

it("preserva lucro e taxa digitados na mesma linha, como células independentes", () => {
  const snapshot = referenceSnapshot();
  snapshot.calculationMode = "spreadsheet";
  snapshot.assumptions = {
    discountRate: "0.2",
    perpetualGrowth: "0.03",
    growthOverride: null,
    safetyMargin: null,
  };
  snapshot.projections = [
    { profit: "1000", growth: "0.5" },
    { profit: null, growth: "0.1" },
    { profit: null, growth: "0.2" },
  ];
  const before = structuredClone(snapshot);
  expect(calculateSnapshot(snapshot).projections.map((row) => row.profit)).toEqual([
    "1000",
    "1100",
    "1320",
  ]);
  expect(snapshot).toEqual(before);
});

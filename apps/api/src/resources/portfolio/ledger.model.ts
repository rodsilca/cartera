import type { AssetType, OpeningBalance, PortfolioEntry } from "@carteira/contracts/portfolio";
import { decimal } from "@carteira/valuation/decimal";
import { z } from "zod";

export function ledgerError(message: string): never {
  throw new z.ZodError([{ code: "custom", path: [], message }]);
}

export function replayLedger(
  assetType: AssetType,
  opening: OpeningBalance | null,
  entries: PortfolioEntry[],
) {
  let quantity = decimal(opening?.quantity ?? 0);
  let cost = quantity.times(opening?.averagePrice ?? 0);
  const ordered = [...entries].sort(
    (a, b) =>
      a.date.localeCompare(b.date) ||
      (a.sequence ?? 0) - (b.sequence ?? 0) ||
      a.id.localeCompare(b.id),
  );
  for (const entry of ordered) {
    if (opening && entry.date < opening.date)
      ledgerError(
        "Lançamento anterior ao saldo inicial. Ajuste primeiro a data e os valores do saldo inicial.",
      );
    const units = decimal(entry.quantity);
    const gross = units.times(entry.price);
    if (assetType === "fixed_income") {
      if (entry.side === "buy") cost = cost.plus(gross).plus(entry.costs);
      else {
        if (
          !cost.gt(0) ||
          !entry.referenceBalance ||
          !decimal(entry.referenceBalance).gt(0) ||
          gross.gt(entry.referenceBalance)
        )
          ledgerError(
            "Informe o saldo anterior ao resgate, que deve cobrir o valor resgatado e ter capital aplicado disponível.",
          );
        cost = cost.times(decimal(entry.referenceBalance).minus(gross)).div(entry.referenceBalance);
      }
      quantity = cost.gt(0) ? decimal(1) : decimal(0);
    } else if (entry.side === "buy") {
      cost = cost.plus(gross).plus(entry.costs);
      quantity = quantity.plus(units);
    } else {
      if (units.gt(quantity))
        ledgerError(
          "A venda deixa a quantidade negativa na data do lançamento ou em uma operação posterior.",
        );
      cost = quantity.isZero() ? decimal(0) : cost.times(quantity.minus(units)).div(quantity);
      quantity = quantity.minus(units);
    }
    if (quantity.gte("1e29") || cost.gte("1e24"))
      ledgerError("A posição excede o limite de armazenamento.");
  }
  return {
    quantity: quantity.toFixed(),
    averagePrice: quantity.gt(0) ? cost.div(quantity).toFixed(16) : "0",
  };
}

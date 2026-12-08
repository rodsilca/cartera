import type { AnnualProfit, Capital, Observation } from "@carteira/contracts/market-data";

function disclosureRank(observation: Observation) {
  const document = /DFP (\d{4}-\d{2}-\d{2}) v(\d+)(?:; divulgação (\d{4}-\d{2}-\d{2}))?/.exec(
    observation.version,
  );
  return {
    disclosedAt: document?.[3] ?? document?.[1] ?? observation.period,
    reference: document?.[1] ?? observation.period,
    version: Number(document?.[2] ?? 0),
  };
}

function compareDisclosures(candidate: Observation, previous: Observation) {
  const next = disclosureRank(candidate);
  const old = disclosureRank(previous);
  return (
    next.disclosedAt.localeCompare(old.disclosedAt) ||
    next.reference.localeCompare(old.reference) ||
    next.version - old.version
  );
}

export function mergeFinancials(
  previous: { profits: AnnualProfit[]; capital: Capital },
  incoming: { profits: AnnualProfit[]; capital: Capital },
) {
  const profits = new Map(previous.profits.map((item) => [item.year, item]));
  for (const candidate of incoming.profits) {
    const old = profits.get(candidate.year);
    if (!old || compareDisclosures(candidate.profit, old.profit) >= 0)
      profits.set(candidate.year, candidate);
  }
  const oldCapital = previous.capital.issued ?? previous.capital.treasury;
  const newCapital = incoming.capital.issued ?? incoming.capital.treasury;
  const capital =
    newCapital &&
    (!oldCapital ||
      newCapital.period > oldCapital.period ||
      (newCapital.period === oldCapital.period && compareDisclosures(newCapital, oldCapital) >= 0))
      ? incoming.capital
      : previous.capital;
  return { profits: [...profits.values()].sort((a, b) => a.year - b.year), capital };
}

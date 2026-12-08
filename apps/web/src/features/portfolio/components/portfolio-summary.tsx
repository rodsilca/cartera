import type { Portfolio } from "@carteira/contracts/portfolio";

import { decimal } from "@carteira/valuation/decimal";

import { money, percent } from "@/lib/format";

import { differenceClass } from "./portfolio-section";

export function PortfolioSummary({ portfolio }: { portfolio: Portfolio }) {
  const comparable = portfolio.rows
    .filter((row) => row.differencePercent !== null)
    .sort((a, b) => decimal(b.differencePercent!).cmp(a.differencePercent!));

  const profits = portfolio.rows.filter(
    (row) => row.difference !== null && decimal(row.difference).gt(0),
  ).length;

  const losses = portfolio.rows.filter(
    (row) => row.difference !== null && decimal(row.difference).lt(0),
  ).length;

  const neutral = portfolio.rows.filter(
    (row) => row.difference !== null && decimal(row.difference).isZero(),
  ).length;

  const known = portfolio.rows.length - portfolio.missing;

  const label = (row: Portfolio["rows"][number]) =>
    row.assetType === "fixed_income" || row.assetType === "treasury" ? row.name : row.ticker;

  return (
    <div className="portfolio-overview" aria-label="Resumo geral da carteira">
      <section>
        <h2>Patrimônio total</h2>
        <strong className="overview-value">{money(portfolio.current)}</strong>
        <span className={differenceClass(portfolio.difference)}>
          {percent(portfolio.differencePercent)} · {money(portfolio.difference)}
        </span>
        <p className="muted">
          Valor investido <b>{money(portfolio.invested)}</b>
        </p>
      </section>

      <section>
        <h2>Destaques da carteira</h2>
        <div className="position-highlights">
          {[
            ["Melhor posição", comparable[0]],
            ["Pior posição", comparable.at(-1)],
          ].map(([title, row]) => {
            const position = row as Portfolio["rows"][number] | undefined;
            return (
              <div key={title as string}>
                <span className="muted">{title as string}</span>
                <strong>{position ? label(position) : "Indisponível"}</strong>
                <span className={differenceClass(position?.difference)}>
                  {percent(position?.differencePercent)}
                </span>
              </div>
            );
          })}
        </div>
        <small className="muted">Variação sobre o custo das posições abertas.</small>
      </section>

      <section>
        <h2>Posições no lucro</h2>
        <strong className="overview-value">
          {profits} de {known}{" "}
          <small>{known ? percent(decimal(profits).div(known).toFixed()) : ""}</small>
        </strong>
        <div
          className="profit-meter"
          role="img"
          aria-label={`${profits} no lucro, ${losses} no prejuízo, ${neutral} neutras, ${portfolio.missing} pendentes`}
        >
          <span style={{ width: `${known ? (profits / known) * 100 : 0}%` }} />
          <i style={{ width: `${known ? (losses / known) * 100 : 0}%` }} />
        </div>
        <div className="profit-labels">
          <span className="positive">{profits} no lucro</span>
          <span className="negative">{losses} no prejuízo</span>
        </div>
        <small className="muted">
          {neutral} neutras · {portfolio.missing} sem preço ou saldo
        </small>
      </section>
    </div>
  );
}

"use client";

import { useState } from "react";

import {
  assetTypes,
  assetTypeLabels,
  type Portfolio,
  type PortfolioHistory,
} from "@carteira/contracts/portfolio";

import { decimal } from "@carteira/valuation/decimal";

import { money, percent } from "@/lib/format";

import { evolutionSeries } from "../history";

export function PeriodFilter({
  value,
  onChange,
  label = "Período",
}: {
  value: string;
  onChange: (value: string) => void;
  label?: string;
}) {
  return (
    <select
      className="form-select"
      aria-label={label}
      value={value}
      onChange={(event) => onChange(event.target.value)}
    >
      {[
        ["3", "Últimos 3 meses"],
        ["6", "Últimos 6 meses"],
        ["12", "Últimos 12 meses"],
        ["24", "2 anos"],
        ["all", "Todo o histórico"],
      ].map(([key, label]) => (
        <option key={key} value={key}>
          {label}
        </option>
      ))}
    </select>
  );
}

export function TypeFilter({
  value,
  onChange,
  label = "Tipo de ativo",
}: {
  value: string;
  onChange: (value: string) => void;
  label?: string;
}) {
  return (
    <select
      className="form-select"
      aria-label={label}
      value={value}
      onChange={(event) => onChange(event.target.value)}
    >
      <option value="all">Todos os tipos</option>
      {assetTypes.map((type) => (
        <option key={type} value={type}>
          {assetTypeLabels[type]}
        </option>
      ))}
    </select>
  );
}

export function chartDate(date: string) {
  return date.length === 7 ? `${date.slice(5)}/${date.slice(0, 4)}` : date;
}

export function BarChart({
  data,
  labels,
  flows = false,
}: {
  data: { date: string; first: string; second: string | null; observed?: string; stale?: number }[];
  labels: [string, string];
  flows?: boolean;
}) {
  const [active, setActive] = useState<number | null>(null);

  const max = Math.max(
    1,
    ...data.flatMap((row) => [
      Number(row.first),
      Math.abs(Number(row.second ?? 0)),
      flows ? 0 : Number(row.first) + Number(row.second ?? 0),
    ]),
  );

  const hasNegative = flows || data.some((row) => Number(row.second) < 0);

  const height = hasNegative ? 120 : 220;

  const base = hasNegative ? 170 : 245;

  const step = 760 / Math.max(data.length, 1);

  const width = Math.min(45, step * 0.65);

  const selected = active === null ? null : data[active];

  if (!data.length) return <div className="chart-empty">Nenhum dado neste período.</div>;

  return (
    <>
      <div className="chart-legend">
        <span>
          <i className="legend-invested" />
          {labels[0]}
        </span>
        <span>
          <i className={flows ? "legend-sale" : "legend-gain"} />
          {labels[1]}
        </span>
      </div>
      <div className="bar-chart-wrap">
        <svg viewBox="0 0 860 340" role="img" aria-label={`${labels.join(" e ")} por período`}>
          {[0, 0.5, 1].map((tick) => (
            <g key={tick}>
              <line
                x1="85"
                x2="845"
                y1={base - tick * height}
                y2={base - tick * height}
                className="chart-grid"
              />
              <text x="76" y={base - tick * height + 4} textAnchor="end" className="chart-label">
                {new Intl.NumberFormat("pt-BR", {
                  notation: "compact",
                  style: "currency",
                  currency: "BRL",
                  maximumFractionDigits: 1,
                }).format(tick * max)}
              </text>
            </g>
          ))}

          {hasNegative && (
            <text x="76" y="290" textAnchor="end" className="chart-label">
              {money((-max).toString())}
            </text>
          )}

          {data.map((row, index) => {
            const x = 85 + step * (index + 0.5) - width / 2;

            const first = (Number(row.first) / max) * height;

            const second = (Math.abs(Number(row.second ?? 0)) / max) * height;

            const negative = flows || Number(row.second) < 0;

            return (
              <g
                key={row.date}
                tabIndex={0}
                role="button"
                aria-label={`${chartDate(row.date)}: ${row.observed === "" ? "Sem observação" : `${labels[0]} ${money(row.first)}, ${labels[1]} ${money(row.second)}`}`}
                onFocus={() => setActive(index)}
                onBlur={() => setActive(null)}
                onMouseEnter={() => setActive(index)}
                onMouseLeave={() => setActive(null)}
                onClick={() => setActive(active === index ? null : index)}
              >
                <title>
                  {chartDate(row.date)} · {money(row.first)} · {money(row.second)}
                </title>

                <rect x={x - 4} y="55" width={width + 8} height="260" fill="transparent" />

                {row.observed !== "" && (
                  <>
                    <rect
                      x={x}
                      y={base - first}
                      width={width}
                      height={Math.max(first, 1)}
                      rx="3"
                      className="bar-invested"
                    />
                    {row.second !== null && (
                      <rect
                        x={x}
                        y={negative ? base : base - first - second}
                        width={width}
                        height={second}
                        rx="3"
                        className={flows || negative ? "bar-sale" : "bar-gain"}
                      />
                    )}
                  </>
                )}

                <text
                  transform={`translate(${x + width / 2},322) rotate(-35)`}
                  textAnchor="end"
                  className="chart-label"
                >
                  {chartDate(row.date)}
                </text>
              </g>
            );
          })}
        </svg>

        {selected && (
          <div className="chart-tooltip" role="status">
            <strong>{chartDate(selected.date)}</strong>
            {selected.observed === "" ? (
              <p>Sem observação</p>
            ) : (
              <>
                <p>
                  {labels[0]}: {money(selected.first)}
                </p>
                <p>
                  {labels[1]}: {money(selected.second)}
                </p>
                {selected.observed && (
                  <small>
                    Observado em {selected.observed.split("-").reverse().join("/")}
                    {selected.stale ? " · contém preços antigos" : ""}
                  </small>
                )}
              </>
            )}
          </div>
        )}
      </div>
      <details className="chart-data">
        <summary>Ver dados do gráfico</summary>
        <div className="positions-table">
          <table>
            <thead>
              <tr>
                <th>Período</th>
                <th>{labels[0]}</th>
                <th>{labels[1]}</th>
              </tr>
            </thead>
            <tbody>
              {data.map((row) => (
                <tr key={row.date}>
                  <td>
                    {chartDate(row.date)}
                    {row.observed ? ` · ${row.observed.split("-").reverse().join("/")}` : ""}
                  </td>
                  <td>{row.observed === "" ? "Sem observação" : money(row.first)}</td>
                  <td>{money(row.second)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </>
  );
}

const colors = ["#88c5ff", "#fff0a4", "#49dfa5", "#dec2f5", "#ffb0bf"];

export function PortfolioCharts({
  portfolio,
  history,
}: {
  portfolio: Portfolio;
  history: PortfolioHistory;
}) {
  const [period, setPeriod] = useState("12");

  const [type, setType] = useState("all");

  const [distributionType, setDistributionType] = useState("all");

  const rows =
    distributionType === "all"
      ? (portfolio.sections ?? [])
          .filter((section) => section.rows.length)
          .map((section) => ({ label: assetTypeLabels[section.assetType], value: section.current }))
      : portfolio.rows
          .filter((row) => row.assetType === distributionType)
          .map((row) => ({
            label:
              row.assetType === "treasury" || row.assetType === "fixed_income"
                ? row.name
                : row.ticker,
            value: row.current,
          }));

  const incomplete = rows.some((row) => row.value === null);

  const total = rows.reduce((sum, row) => sum.plus(row.value ?? 0), decimal(0));

  let offset = 0;

  return (
    <div className="portfolio-charts">
      <section className="chart-panel">
        <div className="chart-heading">
          <h2>Evolução do patrimônio</h2>
          <div className="chart-filters">
            <PeriodFilter value={period} onChange={setPeriod} label="Período da evolução" />
            <TypeFilter value={type} onChange={setType} label="Tipo na evolução" />
          </div>
        </div>
        <BarChart
          data={evolutionSeries(history, period, type)}
          labels={["Custo das posições", "Valorização / desvalorização"]}
        />
        <p className="muted text-xs">
          Última observação de cada mês. Histórico iniciado na implantação; períodos sem observações
          ficam sem dados.
        </p>
      </section>

      <section className="chart-panel">
        <div className="chart-heading">
          <h2>Ativos na carteira</h2>
          <TypeFilter
            value={distributionType}
            onChange={setDistributionType}
            label="Tipo na distribuição"
          />
        </div>
        {incomplete ? (
          <div className="chart-empty">Distribuição pendente: há posições sem preço ou saldo.</div>
        ) : total.lte(0) ? (
          <div className="chart-empty">
            Adicione posições com valor atual para visualizar a distribuição.
          </div>
        ) : (
          <div className="distribution-content">
            <svg
              viewBox="0 0 220 220"
              role="img"
              aria-label="Distribuição do valor atual da carteira"
            >
              <circle
                cx="110"
                cy="110"
                r="76"
                fill="none"
                stroke="var(--secondary)"
                strokeWidth="43"
              />
              {rows.map((row, index) => {
                const share = decimal(row.value ?? 0)
                  .div(total)
                  .toNumber();
                const start = offset;
                offset += share * 100;
                return (
                  <circle
                    key={row.label}
                    cx="110"
                    cy="110"
                    r="76"
                    fill="none"
                    stroke={colors[index % colors.length]}
                    strokeWidth="43"
                    pathLength="100"
                    strokeDasharray={`${share * 100} ${100 - share * 100}`}
                    strokeDashoffset={-start}
                    transform="rotate(-90 110 110)"
                  >
                    <title>
                      {row.label}: {money(row.value)} · {percent(share.toString())}
                    </title>
                  </circle>
                );
              })}
            </svg>
            <ul>
              {rows.map((row, index) => (
                <li key={row.label}>
                  <i style={{ background: colors[index % colors.length] }} />
                  <span>{row.label}</span>
                  <strong>
                    {percent(
                      decimal(row.value ?? 0)
                        .div(total)
                        .toFixed(),
                    )}
                  </strong>
                </li>
              ))}
            </ul>
          </div>
        )}
      </section>
    </div>
  );
}

"use client";

import { Fragment, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { ChevronDown, Search } from "lucide-react";
import { apiRequest } from "@/lib/api-client";
import { dateTime, isStaleQuote, money, percent } from "@/lib/format";
import type { SavedAnalysis } from "@carteira/contracts/analyses";
import type { MarketData, Security } from "@carteira/contracts/market-data";

type AnalysisSummary = Pick<SavedAnalysis, "id" | "name" | "ticker" | "createdAt" | "result">;

function indicatorClass(value: string | null) {
  if (value === null || Number(value) === 0) return "muted";
  return Number(value) > 0 ? "valuation-positive" : "valuation-negative";
}

export function AnalysesView() {
  const [analyses, setAnalyses] = useState<AnalysisSummary[]>([]);
  const [markets, setMarkets] = useState<Record<string, MarketData>>({});
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<Security[]>([]);
  const [searchError, setSearchError] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [expanded, setExpanded] = useState<string[]>([]);

  useEffect(() => {
    apiRequest<AnalysisSummary[]>("/api/analyses")
      .then((items) => {
        setAnalyses(items);
        for (const ticker of new Set(items.map((item) => item.ticker))) {
          void apiRequest<MarketData>(`/api/market/${ticker}?background=1`)
            .then((market) => setMarkets((current) => ({ ...current, [ticker]: market })))
            .catch(() => undefined);
        }
      })
      .catch((cause) => setError(cause.message))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    const running = Object.entries(markets).filter(
      ([, market]) => market.refreshStatus === "running",
    );
    if (!running.length) return;
    const timer = setTimeout(() => {
      for (const [ticker] of running) {
        void apiRequest<MarketData>(`/api/market/${ticker}?background=1`)
          .then((market) => setMarkets((current) => ({ ...current, [ticker]: market })))
          .catch(() =>
            setMarkets((current) => ({
              ...current,
              [ticker]: { ...current[ticker], refreshStatus: "partial" },
            })),
          );
      }
    }, 3000);
    return () => clearTimeout(timer);
  }, [markets]);

  useEffect(() => {
    if (!query) {
      setResults([]);
      setSearchError("");
      return;
    }
    const controller = new AbortController();
    setResults([]);
    const timer = setTimeout(() => {
      apiRequest<Security[]>(`/api/securities?q=${encodeURIComponent(query)}`, {
        signal: controller.signal,
      })
        .then((items) => {
          setResults(items);
          setSearchError("");
        })
        .catch(() => {
          if (!controller.signal.aborted) setSearchError("Não foi possível buscar ações.");
        });
    }, 300);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [query]);

  const groups = useMemo(() => {
    const grouped = new Map<string, AnalysisSummary[]>();
    for (const analysis of [...analyses].sort((a, b) => b.createdAt.localeCompare(a.createdAt))) {
      grouped.set(analysis.ticker, [...(grouped.get(analysis.ticker) ?? []), analysis]);
    }
    return [...grouped.entries()];
  }, [analyses]);

  return (
    <div className="page-wrap">
      <div className="page-title-row">
        <div>
          <h1>Valuation pelo Fluxo de Caixa</h1>
          <p>Seus cenários de lucros descontados.</p>
        </div>
      </div>
      <div className="valuation-list-heading">
        <div>
          <h2>Meus valuations</h2>
          <p className="muted">
            {groups.length} {groups.length === 1 ? "ação salva" : "ações salvas"}
          </p>
        </div>
        <div className="valuation-search">
          <div className="ticker-search">
            <Search size={16} />
            <input
              aria-label="Buscar ticker para calcular valuation"
              placeholder="Buscar ação para calcular valuation"
              value={query}
              onChange={(event) =>
                setQuery(
                  event.target.value
                    .toUpperCase()
                    .replace(/[^A-Z0-9]/g, "")
                    .slice(0, 6),
                )
              }
            />
          </div>
          {query && (
            <div className="valuation-search-results">
              {searchError && <p role="alert">{searchError}</p>}
              {results.map((item) => (
                <Link key={item.ticker} href={`/valuation?ticker=${item.ticker}`}>
                  {item.ticker} <span className="muted">{item.companyName}</span>
                </Link>
              ))}
            </div>
          )}
        </div>
      </div>
      {error && (
        <div className="feedback error" role="alert">
          {error}
        </div>
      )}
      <section className="positions-table valuation-table">
        <table>
          <thead>
            <tr>
              <th>Ação</th>
              <th>Preço</th>
              <th>Preço teto</th>
              <th>Upside</th>
              <th>Salvo em</th>
              <th>
                <span className="sr-only">Histórico</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {groups.map(([ticker, items]) => {
              const latest = items[0];
              const market = markets[ticker];
              const open = expanded.includes(ticker);
              return (
                <Fragment key={ticker}>
                  <tr>
                    <td>
                      <Link className="valuation-ticker" href={`/valuation?ticker=${ticker}`}>
                        <strong>{ticker}</strong>
                        <span>{market?.security.companyName ?? ""}</span>
                      </Link>
                    </td>
                    <td>
                      {money(market?.quote?.value)}
                      <small className="valuation-detail">
                        {market?.quote
                          ? `${isStaleQuote(market.quote.period) ? "Antiga · " : ""}${dateTime(market.quote.period)}`
                          : "Cotação indisponível"}
                      </small>
                    </td>
                    <td className="blue">{money(latest.result.pricePerShare)}</td>
                    <td
                      className={indicatorClass(latest.result.indicator)}
                      title="Diferença em relação ao valor projetado"
                    >
                      {percent(latest.result.indicator)}
                    </td>
                    <td>{dateTime(latest.createdAt)}</td>
                    <td>
                      <button
                        type="button"
                        className="valuation-expand"
                        aria-label={`Histórico de ${ticker}`}
                        aria-expanded={open}
                        onClick={() =>
                          setExpanded((current) =>
                            open ? current.filter((item) => item !== ticker) : [...current, ticker],
                          )
                        }
                      >
                        <ChevronDown
                          size={18}
                          style={{ transform: open ? "rotate(180deg)" : undefined }}
                        />
                      </button>
                    </td>
                  </tr>
                  {open && (
                    <tr>
                      <td colSpan={6}>
                        <div className="valuation-history">
                          <h3>Histórico de valuations</h3>
                          {items.map((analysis) => (
                            <Link
                              className="valuation-history-item"
                              key={analysis.id}
                              href={`/valuation?analysis=${analysis.id}`}
                            >
                              <span>
                                <small>Salvo em</small>
                                {dateTime(analysis.createdAt)}
                                <small>{analysis.name}</small>
                              </span>
                              <span>
                                <small>Preço teto</small>
                                {money(analysis.result.pricePerShare)}
                              </span>
                              <span>
                                <small>Período</small>
                                {analysis.result.projections.length} anos
                              </span>
                              <span className={indicatorClass(analysis.result.indicator)}>
                                <small>Upside</small>
                                {percent(analysis.result.indicator)}
                              </span>
                            </Link>
                          ))}
                        </div>
                      </td>
                    </tr>
                  )}
                </Fragment>
              );
            })}
            {!groups.length && (
              <tr>
                <td colSpan={6}>
                  <div className="empty-state">
                    <h2>
                      {loading
                        ? "Buscando análises…"
                        : error
                          ? "Não foi possível carregar as análises"
                          : "Comece seu primeiro valuation"}
                    </h2>
                    <p>Busque uma ação acima para iniciar.</p>
                  </div>
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </section>
      <p className="muted valuation-footnote">
        Upside: diferença em relação ao valor projetado, calculada com a cotação salva em cada
        análise.
      </p>
    </div>
  );
}

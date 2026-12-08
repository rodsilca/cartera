"use client";

import { useCallback, useEffect, useState } from "react";

import { Plus, PencilLine, Trash2 } from "lucide-react";

import {
  assetTypeLabels,
  type AssetType,
  type Portfolio,
  type PortfolioHistory,
  type PortfolioEntry,
  type PortfolioPosition,
} from "@carteira/contracts/portfolio";

import { Button } from "@/components/ui/button";

import { Input } from "@/components/ui/input";

import { Dialog, DialogContent, DialogTitle, DialogDescription } from "@/components/ui/dialog";

import { apiRequest } from "@/lib/api-client";

import { money, number } from "@/lib/format";

import { flowSeries, entryTotal, periodStart } from "../history";

import { BarChart, TypeFilter, PeriodFilter } from "./portfolio-charts";

import { EntryDialog } from "./entry-dialog";

import { PositionDialog } from "./position-dialog";

import { observationDate } from "./portfolio-section";

export function HistoryView() {
  const [history, setHistory] = useState<PortfolioHistory | null>(null);

  const [portfolio, setPortfolio] = useState<Portfolio | null>(null);

  const [error, setError] = useState("");

  const [loading, setLoading] = useState(true);

  const [notice, setNotice] = useState("");

  const [period, setPeriod] = useState("24");

  const [type, setType] = useState("all");

  const [group, setGroup] = useState("month");

  const [search, setSearch] = useState("");

  const [listPeriod, setListPeriod] = useState("all");

  const [listType, setListType] = useState("all");

  const [side, setSide] = useState("all");

  const [form, setForm] = useState<{ entry?: PortfolioEntry } | null>(null);

  const [opening, setOpening] = useState<PortfolioPosition | null>(null);

  const [removing, setRemoving] = useState<PortfolioEntry | null>(null);

  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      setPortfolio(await apiRequest<Portfolio>("/api/portfolio"));
      setHistory(await apiRequest<PortfolioHistory>("/api/portfolio/history"));
    } catch (cause) {
      setError(
        cause instanceof Error ? cause.message : "Não foi possível carregar os lançamentos.",
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => setNotice(""), 4000);
    return () => clearTimeout(timer);
  }, [notice]);

  async function saved() {
    setForm(null);
    setOpening(null);
    setNotice("Lançamento salvo.");
    await load();
  }

  async function remove() {
    if (!removing) return;

    setBusy(true);
    setError("");

    try {
      await apiRequest(`/api/portfolio/entries?id=${removing.id}`, { method: "DELETE" });
      setRemoving(null);
      setNotice("Lançamento excluído.");
      await load();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Não foi possível excluir.");
    } finally {
      setBusy(false);
    }
  }

  const assetFor = (ticker: string) => history?.assets.find((asset) => asset.ticker === ticker);

  const labelFor = (ticker: string) => {
    const asset = assetFor(ticker);
    return asset?.assetType === "fixed_income" || asset?.assetType === "treasury"
      ? asset.name
      : ticker;
  };

  const entries =
    history?.entries
      .filter((entry) => {
        const asset = assetFor(entry.ticker);
        return (
          entry.date >= periodStart(listPeriod) &&
          (listType === "all" || asset?.assetType === listType) &&
          (side === "all" || entry.side === side) &&
          `${entry.ticker} ${asset?.name}`
            .toLocaleLowerCase("pt-BR")
            .includes(search.toLocaleLowerCase("pt-BR"))
        );
      })
      .toReversed() ?? [];

  return (
    <div className="page-wrap">
      <div className="page-title-row">
        <div>
          <h1>Lançamentos</h1>
          <p>Suas compras, vendas, aportes e resgates em um só histórico.</p>
        </div>
        <Button
          onClick={() => {
            setError("");
            setForm({});
          }}
          disabled={!history}
        >
          <Plus />
          Adicionar lançamento
        </Button>
      </div>

      {error && (
        <div className="feedback error" role="alert">
          {error}
          <Button variant="outline" onClick={() => void load()} disabled={loading}>
            Tentar novamente
          </Button>
        </div>
      )}

      {notice && (
        <div className="portfolio-toast" role="status">
          {notice}
        </div>
      )}

      {loading && !history && <p role="status">Carregando lançamentos…</p>}

      {history && (
        <>
          <section className="chart-panel">
            <div className="chart-heading">
              <h2>Consolidação de aportes</h2>
              <div className="chart-filters">
                <select
                  className="form-select"
                  aria-label="Agrupamento da consolidação"
                  value={group}
                  onChange={(event) => setGroup(event.target.value)}
                >
                  <option value="month">Mensal</option>
                  <option value="year">Anual</option>
                </select>
                <PeriodFilter value={period} onChange={setPeriod} label="Período da consolidação" />
                <TypeFilter value={type} onChange={setType} label="Tipo na consolidação" />
              </div>
            </div>
            <BarChart
              data={flowSeries(history, period, type, group)}
              labels={["Compras / Aportes", "Vendas / Resgates"]}
              flows
            />
            <p className="muted text-xs">
              Compras incluem custos; vendas mostram o valor líquido. Saldos iniciais não são
              aportes.
            </p>
          </section>

          <section className="chart-panel history-panel">
            <div className="chart-heading">
              <h2>Histórico de lançamentos</h2>
              <Input
                aria-label="Buscar ativo nos lançamentos"
                placeholder="Buscar ativo"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
              />
            </div>
            <div className="history-filters">
              <PeriodFilter
                value={listPeriod}
                onChange={setListPeriod}
                label="Período dos lançamentos"
              />
              <TypeFilter value={listType} onChange={setListType} label="Tipo nos lançamentos" />
              <select
                className="form-select"
                aria-label="Operação nos lançamentos"
                value={side}
                onChange={(event) => setSide(event.target.value)}
              >
                <option value="all">Todas as operações</option>
                <option value="buy">Compra / Aporte</option>
                <option value="sell">Venda / Resgate</option>
              </select>
            </div>
            <div className="positions-table">
              <table className="history-table">
                <thead>
                  <tr>
                    <th>Ativo</th>
                    <th>Tipo</th>
                    <th>Operação</th>
                    <th>Quantidade</th>
                    <th>Preço / Valor</th>
                    <th>Custos</th>
                    <th>Total líquido</th>
                    <th>Data</th>
                    <th>Opções</th>
                  </tr>
                </thead>
                <tbody>
                  {entries.map((entry) => {
                    const asset = assetFor(entry.ticker);
                    const manual = asset?.assetType === "fixed_income";
                    return (
                      <tr key={entry.id}>
                        <td>
                          <strong>{labelFor(entry.ticker)}</strong>
                        </td>
                        <td>{asset ? assetTypeLabels[asset.assetType] : ""}</td>
                        <td className={entry.side === "buy" ? "positive" : "negative"}>
                          {entry.side === "buy"
                            ? manual
                              ? "Aporte"
                              : "Compra"
                            : manual
                              ? "Resgate"
                              : "Venda"}
                        </td>
                        <td>
                          {manual
                            ? "—"
                            : number(entry.quantity, asset?.assetType === "treasury" ? 2 : 0)}
                        </td>
                        <td>{money(entry.price)}</td>
                        <td>{money(entry.costs)}</td>
                        <td>{money(entryTotal(entry))}</td>
                        <td>{observationDate(entry.date)}</td>
                        <td>
                          <Button
                            variant="ghost"
                            size="icon-sm"
                            aria-label={`Editar lançamento ${labelFor(entry.ticker)} ${entry.date}`}
                            onClick={() => setForm({ entry })}
                          >
                            <PencilLine />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon-sm"
                            aria-label={`Excluir lançamento ${labelFor(entry.ticker)} ${entry.date}`}
                            onClick={() => setRemoving(entry)}
                          >
                            <Trash2 />
                          </Button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
              {!entries.length && (
                <p className="chart-empty">Nenhum lançamento para os filtros selecionados.</p>
              )}
            </div>
          </section>

          <details className="chart-panel opening-panel">
            <summary>Saldos iniciais ({history.openings.length})</summary>
            <p className="muted text-sm">
              Posições anteriores ao histórico, sem data de compra conhecida. Corrigir um saldo
              inicial recalcula as operações seguintes. Observações de patrimônio de dias anteriores
              preservam os valores observados.
            </p>
            <div className="positions-table">
              <table className="history-table">
                <thead>
                  <tr>
                    <th>Ativo</th>
                    <th>Data inicial</th>
                    <th>Quantidade</th>
                    <th>Preço médio / Aplicado</th>
                    <th>Opções</th>
                  </tr>
                </thead>
                <tbody>
                  {history.openings.map((balance) => (
                    <tr key={balance.ticker}>
                      <td>{labelFor(balance.ticker)}</td>
                      <td>{observationDate(balance.date)}</td>
                      <td>{number(balance.quantity)}</td>
                      <td>{money(balance.averagePrice)}</td>
                      <td>
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => {
                            const asset = assetFor(balance.ticker)!;
                            const current = portfolio?.rows.find(
                              (row) => row.ticker === balance.ticker,
                            );
                            setOpening({
                              ...asset,
                              ...balance,
                              invested: "0",
                              current: null,
                              difference: null,
                              differencePercent: null,
                              stale: false,
                              quote: current?.quote ?? null,
                            });
                          }}
                        >
                          Corrigir saldo inicial
                        </Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </details>
        </>
      )}

      {form && history && (
        <EntryDialog
          entry={form.entry}
          initialType={assetFor(form.entry?.ticker ?? "")?.assetType ?? ("stock" as AssetType)}
          knownAssets={history.assets}
          onClose={() => setForm(null)}
          onSaved={() => void saved()}
        />
      )}

      {opening && (
        <PositionDialog
          position={opening}
          initialType={opening.assetType}
          openingDate={history?.openings.find((row) => row.ticker === opening.ticker)?.date}
          existingTickers={[]}
          onClose={() => setOpening(null)}
          onSaved={() => void saved()}
        />
      )}

      <Dialog
        open={!!removing}
        onOpenChange={(open) => {
          if (!open && !busy) {
            setRemoving(null);
            setError("");
          }
        }}
      >
        <DialogContent>
          <DialogTitle>Excluir lançamento?</DialogTitle>
          <DialogDescription>
            A posição será recalculada. A exclusão será bloqueada se uma venda posterior ficar sem
            saldo.
          </DialogDescription>
          {error && (
            <p role="alert" className="error-text">
              {error}
            </p>
          )}
          <div className="flex justify-end gap-2">
            <Button
              variant="outline"
              disabled={busy}
              onClick={() => {
                setRemoving(null);
                setError("");
              }}
            >
              Cancelar
            </Button>
            <Button variant="destructive" disabled={busy} onClick={() => void remove()}>
              {busy ? "Excluindo…" : "Excluir lançamento"}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}

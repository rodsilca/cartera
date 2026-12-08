"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import { useSearchParams, useRouter } from "next/navigation";

import { ArrowDownToLine, RefreshCw, Save, AlertCircle, Check, LockKeyhole } from "lucide-react";

import { Button } from "@/components/ui/button";

import { Input } from "@/components/ui/input";

import { Dialog, DialogContent, DialogTitle, DialogDescription } from "@/components/ui/dialog";

import { securities } from "@carteira/contracts/catalog";

import type {
  MarketData,
  AdjustableField,
  ManualAdjustment,
} from "@carteira/contracts/market-data";

import {
  emptyAssumptions,
  type AnalysisSnapshot,
  type SavedAnalysis,
  type Assumptions,
} from "@carteira/contracts/analyses";

import { apiRequest } from "@/lib/api-client";

import { dateTime, money, isStaleQuote } from "@/lib/format";

import { effectiveObservation, officialObservation } from "@carteira/valuation/resolve-input";

import { AdjustmentDialog, fieldNames } from "./adjustment-dialog";

import { ProfitTable } from "./profit-table";
import { TickerLogo } from "./ticker-logo";

import { ValuationSidebar } from "./valuation-sidebar";

import { calculateSnapshot, canSaveSnapshot } from "@carteira/valuation/snapshot-model";

function blankSnapshot(ticker: string): AnalysisSnapshot {
  return {
    calculationMode: "spreadsheet",
    shareBasis: "net",

    market: {
      security: securities.find((item) => item.ticker === ticker) ?? {
        ticker,
        companyName: ticker,
        cvmCode: null,
        cnpj: null,
        shareClass: ticker.endsWith("3") ? "ON" : "PN",
      },

      profits: [],

      capital: { issued: null, treasury: null },

      indicators: [],

      quote: null,

      issues: [],

      updatedAt: null,

      coverage: { firstYear: 2021, lastYear: new Date().getFullYear() },
    },

    baseYear: new Date().getFullYear() - 1,

    adjustments: {},

    assumptions: { ...emptyAssumptions, perpetualGrowth: "0.03" },
  };
}

export function ValuationDashboard() {
  const search = useSearchParams();

  const router = useRouter();

  const ticker = /^[A-Z]{4}[3-8]$/.test(search.get("ticker") ?? "")
    ? search.get("ticker")!
    : "BBDC3";

  const analysisId = search.get("analysis");

  const [snapshot, setSnapshot] = useState<AnalysisSnapshot>(() => blankSnapshot(ticker));

  const [saved, setSaved] = useState<SavedAnalysis | null>(null);

  const [loading, setLoading] = useState(true);

  const [error, setError] = useState("");

  const [status, setStatus] = useState("");

  const [editing, setEditing] = useState<AdjustableField | null>(null);

  const [saving, setSaving] = useState(false);

  const [saveOpen, setSaveOpen] = useState(false);

  const [analysisName, setAnalysisName] = useState("");

  const [generation, setGeneration] = useState(0);

  const activeSelection = useRef("");
  activeSelection.current = `${ticker}:${analysisId ?? ""}`;

  const pendingScenario = useRef<AnalysisSnapshot | null>(null);

  const result = useMemo(
    () => (saved ? saved.result : calculateSnapshot(snapshot)),

    [snapshot, saved],
  );

  const quote = effectiveObservation(snapshot, "quote");

  const oldQuote = quote ? isStaleQuote(quote.period) : false;

  useEffect(() => {
    const controller = new AbortController();

    setLoading(true);

    setError("");

    setStatus("");

    async function load() {
      try {
        if (analysisId) {
          const analysis = await apiRequest<SavedAnalysis>(`/api/analyses/${analysisId}`, {
            signal: controller.signal,
          });

          if (controller.signal.aborted) return;
          setSaved(analysis);

          setSnapshot(analysis.snapshot);
        } else {
          setSaved(null);

          if (pendingScenario.current) {
            setSnapshot(pendingScenario.current);

            pendingScenario.current = null;

            setStatus("Novo cenário criado com os dados do retrato. Salvar gera outra análise.");
          } else {
            setSnapshot(blankSnapshot(ticker));

            const market = await apiRequest<MarketData>(`/api/market/${ticker}?background=1`, {
              signal: controller.signal,
            });

            if (controller.signal.aborted) return;
            setSnapshot({
              ...blankSnapshot(ticker),

              market,

              baseYear: market.profits.at(-1)?.year ?? new Date().getFullYear() - 1,
            });
          }
        }

        setGeneration((value) => value + 1);
      } catch (error) {
        if (!controller.signal.aborted)
          setError(error instanceof Error ? error.message : "Não foi possível abrir os dados.");
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }

    void load();

    return () => controller.abort();
  }, [ticker, analysisId]);

  const refresh = useCallback(
    async (force = true) => {
      if (saved) return;

      const selection = activeSelection.current;

      setError("");

      setStatus("");

      try {
        const market = await apiRequest<MarketData>(
          `/api/market/${snapshot.market.security.ticker}?background=1`,

          { method: force ? "POST" : "GET" },
        );

        if (selection !== activeSelection.current) return;
        setSnapshot((current) => ({
          ...current,

          market,

          baseYear: current.market.profits.length
            ? current.baseYear
            : (market.profits.at(-1)?.year ?? current.baseYear),
        }));

        setStatus(
          market.issues.length
            ? "Atualização concluída com pendências. Confira os avisos."
            : "Dados de trabalho atualizados. Análises salvas preservadas.",
        );
      } catch (error) {
        if (selection === activeSelection.current)
          setError(error instanceof Error ? error.message : "Não foi possível atualizar os dados.");
      } finally {
        if (selection === activeSelection.current) setLoading(false);
      }
    },

    [snapshot.market.security.ticker, saved],
  );

  useEffect(() => {
    if (saved || analysisId) return;

    const interval = setInterval(
      () => {
        if (document.visibilityState === "visible") void refresh(false);
      },

      30 * 60 * 1000,
    );

    return () => clearInterval(interval);
  }, [refresh, saved, analysisId]);

  useEffect(() => {
    if (saved || analysisId || snapshot.market.refreshStatus !== "running") return;
    const controller = new AbortController();
    const timer = setInterval(async () => {
      try {
        const market = await apiRequest<MarketData>(`/api/market/${ticker}?background=1`, {
          signal: controller.signal,
        });
        if (controller.signal.aborted || market.security.ticker !== ticker) return;
        setSnapshot((current) =>
          current.market.security.ticker !== ticker
            ? current
            : {
                ...current,
                market,
                baseYear:
                  current.market.profits.length ||
                  Object.keys(current.historyAdjustments ?? {}).length ||
                  Object.keys(current.adjustments).length
                    ? current.baseYear
                    : (market.profits.at(-1)?.year ?? current.baseYear),
              },
        );
      } catch (error) {
        if (!controller.signal.aborted)
          setError(error instanceof Error ? error.message : "Falha ao acompanhar a coleta.");
      }
    }, 2000);
    return () => {
      controller.abort();
      clearInterval(timer);
    };
  }, [ticker, analysisId, saved, snapshot.market.refreshStatus]);

  function updateAssumption(field: keyof Assumptions, value: string | null) {
    setSnapshot((current) => ({
      ...current,

      assumptions: { ...current.assumptions, [field]: value },
    }));

    setStatus("");
  }

  function applyAdjustment(field: AdjustableField, value: ManualAdjustment) {
    setSnapshot((current) => ({
      ...current,

      adjustments: { ...current.adjustments, [field]: value },
    }));

    setStatus(
      `${fieldNames[field]}: ajuste aplicado ao cenário. Salve a análise para preservá-lo.`,
    );
  }

  function inlineAdjustment(field: AdjustableField, value: string | null) {
    setSnapshot((current) => {
      const adjustments = { ...current.adjustments };

      if (value == null) delete adjustments[field];
      else {
        const original = officialObservation(current, field);

        const indicator = field === "payout" || field === "roe";

        adjustments[field] = {
          value,

          source: "Entrada manual no site",

          url: window.location.origin,

          period: indicator
            ? String(current.baseYear)
            : field === "quote"
              ? new Date().toISOString()
              : (original?.period ?? new Date().toISOString().slice(0, 10)),

          fetchedAt: new Date().toISOString(),

          version: "manual-v1",

          criterion:
            field === "roe"
              ? "ROI informado pelo usuário para a fórmula; a planilha denomina esta entrada ROE."
              : "Valor informado pelo usuário, como célula editável da planilha.",

          unit: indicator ? "ratio" : field === "quote" ? "BRL" : "shares",

          original,
        };
      }

      return { ...current, adjustments };
    });
  }

  async function save(event: React.FormEvent) {
    event.preventDefault();

    setSaving(true);

    setError("");

    try {
      const analysis = await apiRequest<SavedAnalysis>("/api/analyses", {
        method: "POST",

        body: JSON.stringify({ name: analysisName, snapshot }),
      });

      setSaved(analysis);

      setSaveOpen(false);

      setStatus("Análise salva com dados, fontes e premissas congelados.");

      router.replace(`/valuation?analysis=${analysis.id}`, { scroll: false });
    } catch (error) {
      setError(error instanceof Error ? error.message : "Não foi possível salvar a análise.");
    } finally {
      setSaving(false);
    }
  }

  const canSave = !saved && !loading && canSaveSnapshot(snapshot);

  return (
    <div className="page-wrap">
      <div className="page-title-row">
        <div>
          <h1>{saved ? saved.name : "Valuation de ações"}</h1>

          <p>Histórico, premissas e o valor da sua tese.</p>
        </div>

        <Button variant="outline" disabled={loading || !!saved} onClick={() => void refresh()}>
          <RefreshCw className={loading ? "animate-spin" : ""} />

          {loading ? "Buscando dados…" : "Atualizar dados"}
        </Button>
      </div>

      <section className="security-bar" aria-label="Ação selecionada">
        <div className="security-identity">
          <TickerLogo
            key={snapshot.market.security.ticker}
            ticker={snapshot.market.security.ticker}
          />

          <div className="security-selector">
            <strong>{snapshot.market.security.ticker}</strong>
          </div>

          <span className="class-badge">{snapshot.market.security.shareClass}</span>
        </div>

        <div className="quote-display">
          <div>
            <span>Cotação {snapshot.adjustments.quote ? "manual" : "disponível"}</span>

            <strong>{money(quote?.value)}</strong>

            {!saved && (
              <button
                className="quote-edit"

                type="button"

                disabled={loading}

                onClick={() => setEditing("quote")}
              >
                {quote ? "Ajustar cotação" : "Informar cotação"}
              </button>
            )}
          </div>

          <div className="quote-time">
            <span className={oldQuote || !quote ? "warning-badge" : "data-badge"}>
              {quote ? (oldQuote ? "Cotação antiga" : "Com atraso") : "Cotação pendente"}
            </span>

            <small>
              {quote
                ? `${quote.source} · ${dateTime(quote.period)}`
                : "Informe uma fonte ou configure a brapi"}
            </small>
          </div>
        </div>
      </section>

      {saved && (
        <div className="snapshot-banner">
          <LockKeyhole size={17} />

          <span>
            Retrato salvo em {dateTime(saved.createdAt)}. Modelo{" "}
            {saved.snapshot.calculationMode === "spreadsheet" ? "planilha" : "análise anterior"}.
          </span>

          <Button
            size="sm"

            variant="outline"

            onClick={() => {
              pendingScenario.current = structuredClone(snapshot);

              router.push(`/valuation?ticker=${snapshot.market.security.ticker}`);
            }}
          >
            Criar novo cenário
          </Button>

          <Button
            size="sm"

            variant="ghost"

            onClick={() => router.push(`/valuation?ticker=${snapshot.market.security.ticker}`)}
          >
            Nova análise com dados atuais
          </Button>
        </div>
      )}

      {error && (
        <div className="feedback error" role="alert">
          <AlertCircle size={17} />

          <span>{error}</span>
        </div>
      )}

      {status && (
        <div className="feedback success" role="status">
          <Check size={17} />

          <span>{status}</span>
        </div>
      )}

      {snapshot.market.refreshStatus === "running" && !saved && (
        <p role="status">Atualizando fontes em segundo plano. Você pode continuar editando.</p>
      )}

      {snapshot.market.issues.length > 0 && (
        <details className="provider-notice">
          <summary>
            <AlertCircle size={15} />
            {snapshot.market.issues.length} pendência{snapshot.market.issues.length > 1 ? "s" : ""}{" "}
            na atualização
          </summary>

          <ul>
            {snapshot.market.issues.map((issue) => (
              <li key={issue}>{issue}</li>
            ))}
          </ul>
        </details>
      )}

      <div className="valuation-layout" aria-busy={loading}>
        <ValuationSidebar
          snapshot={snapshot}

          result={result}

          saved={!!saved}

          loading={loading}

          canSave={canSave}

          generation={generation}

          onEdit={setEditing}

          onInlineField={inlineAdjustment}

          onAssumptionChange={updateAssumption}

          onSave={() => {
            setAnalysisName(
              `${snapshot.market.security.ticker} · ${snapshot.baseYear} · Cenário ${new Date().toLocaleDateString("pt-BR")}`,
            );

            setSaveOpen(true);
          }}

          onRestore={() => {
            setSnapshot((current) => ({
              ...current,

              assumptions: { ...emptyAssumptions, perpetualGrowth: "0.03" },

              adjustments: {},

              projections: undefined,

              historyAdjustments: undefined,
            }));

            setGeneration((value) => value + 1);

            setStatus("Premissas e ajustes deste cenário restaurados.");
          }}
        />

        <div className="analysis-column">
          <ProfitTable
            snapshot={snapshot}

            result={result}

            loading={loading}

            locked={!!saved}

            onAssumptionChange={updateAssumption}

            onHistoricalChange={(year, value) =>
              setSnapshot((current) => {
                const historyAdjustments = { ...current.historyAdjustments };

                const original =
                  current.market.profits.find((item) => item.year === year)?.profit ?? null;

                if (value == null) delete historyAdjustments[String(year)];
                else
                  historyAdjustments[String(year)] = {
                    value,

                    source: "Entrada manual no site",

                    url: window.location.origin,

                    period: String(year),

                    fetchedAt: new Date().toISOString(),

                    version: "manual-v1",

                    criterion: "Lucro anual digitado pelo usuário na tabela; original preservado.",

                    unit: "BRL",

                    original,
                  };

                return { ...current, historyAdjustments };
              })
            }

            onProjectionChange={(index, field, value) =>
              setSnapshot((current) => {
                const projections =
                  current.projections?.map((item) => ({ ...item })) ??
                  Array.from({ length: 3 }, () => ({ profit: null, growth: null }));

                projections[index] = { ...projections[index], [field]: value };

                return { ...current, projections };
              })
            }
          />

          {!loading && (result.errors.length > 0 || result.warnings.length > 0) && (
            <section className="calculation-notes" aria-label="Validação do cenário">
              <h2>{result.errors.length ? "Complete o cenário" : "Sobre este cálculo"}</h2>

              <ul>
                {[...result.errors, ...result.warnings].map((message) => (
                  <li key={message}>{message}</li>
                ))}
              </ul>
            </section>
          )}

          <div className="data-updates">
            <ArrowDownToLine size={14} />

            <span>Fundamentos: {dateTime(snapshot.market.updatedAt)}</span>

            <span>Coleta da cotação: {dateTime(quote?.fetchedAt)}</span>
          </div>

          <p className="model-explanation">
            Modelo da planilha: três anos projetados e perpetuidade. Lucros e taxas digitados são
            preservados na análise.
          </p>
        </div>
      </div>

      <AdjustmentDialog
        field={editing}

        snapshot={snapshot}

        onApply={applyAdjustment}

        onRemove={(field) =>
          setSnapshot((current) => {
            const adjustments = { ...current.adjustments };

            delete adjustments[field];

            return { ...current, adjustments };
          })
        }

        onClose={() => setEditing(null)}
      />

      <Dialog open={saveOpen} onOpenChange={setSaveOpen}>
        <DialogContent>
          <form onSubmit={save} className="space-y-4">
            <DialogTitle className="text-xl font-semibold">Salvar análise</DialogTitle>

            <DialogDescription className="text-sm text-muted-foreground">
              Dados, fontes, ajustes e premissas serão preservados neste retrato. Cada salvamento
              cria uma análise.
            </DialogDescription>

            <label className="form-label">
              Nome do cenário
              <Input
                value={analysisName}

                onChange={(event) => setAnalysisName(event.target.value)}

                minLength={2}

                maxLength={100}

                required
              />
            </label>

            <div className="notice">
              {snapshot.market.security.ticker} · Preço por ação: {money(result.pricePerShare)}
            </div>

            {error && (
              <p className="error-text" role="alert">
                {error}
              </p>
            )}

            <Button type="submit" disabled={saving || !canSave}>
              {saving ? <RefreshCw className="animate-spin" /> : <Save />}

              {saving ? "Salvando…" : "Salvar retrato"}
            </Button>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}

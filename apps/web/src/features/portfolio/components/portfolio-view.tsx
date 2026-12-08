"use client";
import { useCallback, useEffect, useState } from "react";
import { Plus, AlertCircle, RefreshCw, CheckCircle2, X } from "lucide-react";
import {
  assetTypes,
  type AssetType,
  type Portfolio,
  type PortfolioPosition,
  type PortfolioSection,
  type PortfolioHistory,
} from "@carteira/contracts/portfolio";
import { Button } from "@/components/ui/button";
import { apiRequest } from "@/lib/api-client";
import { money } from "@/lib/format";
import { EntryDialog } from "./entry-dialog";
import { PortfolioCharts } from "./portfolio-charts";
import { PortfolioSummary } from "./portfolio-summary";
import { PositionDialog } from "./position-dialog";
import { PortfolioAssetSection } from "./portfolio-section";
export function PortfolioView() {
  const [portfolio, setPortfolio] = useState<Portfolio | null>(null);
  const [history, setHistory] = useState<PortfolioHistory | null>(null);
  const [entryForm, setEntryForm] = useState<{
    assetType: AssetType;
    position: PortfolioPosition | null;
    side: "buy" | "sell";
  } | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [message, setMessage] = useState<{ text: string; id: number } | null>(null);
  const [form, setForm] = useState<{
    assetType: AssetType;
    position: PortfolioPosition | null;
  } | null>(null);
  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      setPortfolio(await apiRequest<Portfolio>("/api/portfolio"));
      setHistory(await apiRequest<PortfolioHistory>("/api/portfolio/history"));
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Não foi possível abrir a carteira.");
    } finally {
      setLoading(false);
    }
  }, []);
  useEffect(() => {
    void load();
    const refresh = () => void load();
    window.addEventListener("portfolio-refresh", refresh);
    const interval = setInterval(() => {
      if (document.visibilityState === "visible") void load();
    }, 30 * 60000);
    return () => {
      clearInterval(interval);
      window.removeEventListener("portfolio-refresh", refresh);
    };
  }, [load]);
  useEffect(() => {
    if (!message) return;
    const timeout = setTimeout(() => setMessage(null), 4000);
    return () => clearTimeout(timeout);
  }, [message]);
  function add(assetType: AssetType = "stock") {
    setError("");
    setMessage(null);
    setEntryForm({ assetType, position: null, side: "buy" });
  }
  const sections: PortfolioSection[] =
    portfolio?.sections ??
    assetTypes.map((assetType) => ({
      assetType,
      rows:
        assetType === "stock"
          ? (portfolio?.rows ?? []).map((row) => ({
              ...row,
              assetType: "stock" as const,
              name: row.name ?? row.ticker,
            }))
          : [],
      invested: portfolio?.invested ?? "0",
      current: portfolio?.current ?? null,
      knownCurrent: portfolio?.knownCurrent ?? "0",
      difference: null,
      differencePercent: null,
      missing: portfolio?.missing ?? 0,
      stale: portfolio?.stale ?? 0,
      issues: [],
    }));
  return (
    <div className="page-wrap">
      <div className="page-title-row">
        <div>
          <h1>Sua carteira</h1>
          <p>Seus investimentos, separados por tipo de ativo.</p>
        </div>
        <Button onClick={() => add()}>
          <Plus />
          Adicionar posição
        </Button>
      </div>
      {error && (
        <div className="feedback error" role="alert">
          {error}
          <Button variant="outline" size="sm" onClick={() => void load()} disabled={loading}>
            <RefreshCw />
            Tentar novamente
          </Button>
        </div>
      )}
      {message && (
        <div className="portfolio-toast" role="status" aria-live="polite" aria-atomic="true">
          <CheckCircle2 size={18} aria-hidden="true" />
          <span>{message.text}</span>
          <Button
            variant="ghost"
            size="icon-sm"
            aria-label="Fechar notificação"
            onClick={() => setMessage(null)}
          >
            <X size={16} />
          </Button>
        </div>
      )}
      {portfolio && <PortfolioSummary portfolio={portfolio} />}
      {portfolio && history && <PortfolioCharts portfolio={portfolio} history={history} />}
      {portfolio && (portfolio.missing > 0 || portfolio.stale > 0) && (
        <div className="notice flex gap-2 items-start">
          <AlertCircle size={16} className="shrink-0 mt-0.5" />
          <span>
            {portfolio.missing > 0
              ? `${portfolio.missing} posição sem preço ou saldo. Subtotal conhecido: ${money(portfolio.knownCurrent)}. O total e a diferença estão pendentes. `
              : ""}
            {portfolio.stale > 0
              ? `${portfolio.stale} posição com preço antigo. Confira a data em cada ativo.`
              : ""}
          </span>
        </div>
      )}
      {loading && !portfolio ? (
        <p role="status" className="muted">
          Abrindo carteira…
        </p>
      ) : !portfolio && error ? null : (
        <>
          {!portfolio?.rows.length && (
            <p className="muted portfolio-empty-intro">
              Sua carteira começa com uma posição. Escolha o tipo de ativo para adicionar.
            </p>
          )}
          {sections
            .filter((section) => section.rows.length > 0)
            .map((section) => (
              <PortfolioAssetSection
                key={section.assetType}
                section={section}
                onAdd={() => add(section.assetType)}
                onEdit={(position) => {
                  setMessage(null);
                  setForm({ assetType: position.assetType, position });
                }}
                onRemove={(position) =>
                  setEntryForm({ assetType: position.assetType, position, side: "sell" })
                }
              />
            ))}
        </>
      )}
      <p className="model-explanation">
        A diferença compara o valor disponível com o custo das posições abertas, incluindo os custos
        de compra informados. Não inclui proventos, lucro de posições vendidas ou impostos. FIIs,
        ETFs e ações usam cotações da brapi; Tesouro usa o preço diário de resgate da Bolsai. Renda
        fixa privada usa o saldo manual e não é atualizada pela API.
      </p>
      {portfolio && portfolio.issues.length > 0 && (
        <details className="provider-notice">
          <summary>Pendências dos provedores</summary>
          <ul>
            {portfolio.issues.map((issue) => (
              <li key={issue}>{issue}</li>
            ))}
          </ul>
        </details>
      )}
      {form && (
        <PositionDialog
          position={
            form.position && history
              ? {
                  ...form.position,
                  quantity:
                    history.openings.find((row) => row.ticker === form.position?.ticker)
                      ?.quantity ?? "0",
                  averagePrice:
                    history.openings.find((row) => row.ticker === form.position?.ticker)
                      ?.averagePrice ?? "0",
                }
              : form.position
          }
          openingDate={
            history?.openings.find((row) => row.ticker === form.position?.ticker)?.date ??
            history?.entries.find((row) => row.ticker === form.position?.ticker)?.date
          }
          initialType={form.assetType}
          existingTickers={portfolio?.rows.map((row) => row.ticker) ?? []}
          onClose={() => setForm(null)}
          onSaved={(updated) => {
            setPortfolio(updated);
            void apiRequest<PortfolioHistory>("/api/portfolio/history")
              .then(setHistory)
              .catch(() =>
                setError("Posição salva. Atualize a página para recarregar o histórico."),
              );
            setForm(null);
            setMessage({ text: "Posição salva.", id: Date.now() });
          }}
        />
      )}
      {entryForm && (
        <EntryDialog
          initialType={entryForm.assetType}
          initialSide={entryForm.side}
          position={entryForm.position}
          knownAssets={history?.assets ?? []}
          onClose={() => setEntryForm(null)}
          onSaved={(updated) => {
            setPortfolio(updated);
            setEntryForm(null);
            setMessage({ text: "Lançamento salvo.", id: Date.now() });
            void apiRequest<PortfolioHistory>("/api/portfolio/history")
              .then(setHistory)
              .catch(() =>
                setError("Lançamento salvo. Atualize a página para recarregar o histórico."),
              );
          }}
        />
      )}
    </div>
  );
}

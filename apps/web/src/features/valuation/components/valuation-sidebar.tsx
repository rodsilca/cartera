"use client";

import { Save, RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { decimal } from "@carteira/valuation/decimal";
import { money, number, percent } from "@/lib/format";
import type { AnalysisSnapshot, Assumptions } from "@carteira/contracts/analyses";
import type { AdjustableField } from "@carteira/contracts/market-data";
import type { ValuationResult } from "@carteira/valuation/model";
import { effectiveObservation } from "@carteira/valuation/resolve-input";
import { RateField } from "./rate-field";
import { EditableCell } from "./profit-table";

type SidebarProps = {
  snapshot: AnalysisSnapshot;
  result: ValuationResult;
  saved: boolean;
  loading: boolean;
  canSave: boolean;
  generation: number;
  onEdit: (field: AdjustableField) => void;
  onAssumptionChange: (field: keyof Assumptions, value: string | null) => void;
  onSave: () => void;
  onRestore: () => void;
  onInlineField: (field: AdjustableField, value: string | null) => void;
};

export function ValuationSidebar({
  snapshot,
  result,
  saved,
  loading,
  canSave,
  generation,
  onAssumptionChange,
  onSave,
  onRestore,
  onInlineField,
  onEdit,
}: SidebarProps) {
  const locked = saved || loading;
  const quote = effectiveObservation(snapshot, "quote");
  const shareField = snapshot.shareBasis === "net" ? "net" : "issued";
  const shares = effectiveObservation(snapshot, shareField);
  const shareLabel =
    snapshot.shareBasis === "net" ? "Ações excluindo tesouraria" : "Número total de ações";
  const marketCap = quote && shares ? decimal(quote.value).times(shares.value).toFixed() : null;
  return (
    <aside className="assumptions-column">
      <section className="side-panel" aria-label="Realidade atual">
        <div className="panel-heading">
          <h2>Realidade atual</h2>
        </div>
        <div className="data-row">
          <span>Preço por ação</span>
          <EditableCell
            label="Preço por ação atual"
            value={quote?.value ?? null}
            disabled={locked}
            onChange={(value) => onInlineField("quote", value)}
          />
        </div>
        <div className="data-row">
          <span>{shareLabel}</span>
          <EditableCell
            label={shareLabel}
            value={shares?.value ?? null}
            disabled={locked}
            onChange={(value) => onInlineField(shareField, value)}
          />
        </div>
        <div className="data-row">
          <span>Valor de mercado</span>
          <strong>{money(marketCap)}</strong>
        </div>
        {shares && (
          <p className="panel-footnote">
            Ações em {shares.period} · {shares.source}. Revise eventos de capital posteriores.
          </p>
        )}
        {!saved && (
          <button
            type="button"
            className="text-xs underline text-muted-foreground"
            disabled={loading}
            onClick={() => onEdit(shareField)}
          >
            Revisar fonte e data das ações
          </button>
        )}
      </section>
      <section className="side-panel" aria-label="Premissas">
        <div className="panel-heading">
          <h2>Premissas</h2>
        </div>
        <div className="data-row">
          <span>Payout</span>
          <EditableCell
            label="Payout"
            value={effectiveObservation(snapshot, "payout")?.value ?? null}
            ratio
            disabled={locked}
            onChange={(value) => onInlineField("payout", value)}
          />
        </div>
        <div className="data-row">
          <span>ROI</span>
          <EditableCell
            label="ROI"
            value={effectiveObservation(snapshot, "roe")?.value ?? null}
            ratio
            disabled={locked}
            onChange={(value) => onInlineField("roe", value)}
          />
        </div>
        <div className="data-row">
          <span>Taxa de crescimento</span>
          <strong>{percent(result.appliedGrowth)}</strong>
        </div>
        <p className="panel-footnote">(1 − payout) × ROI. A planilha chama ROI de ROE.</p>
        <RateField
          key={generation}
          label="Taxa de desconto"
          placeholder=""
          value={snapshot.assumptions.discountRate}
          onChange={(value) => onAssumptionChange("discountRate", value)}
          disabled={locked}
        />
        <details className="assumption-reference">
          <summary>Referência da planilha</summary>
          <p>
            Selic citada: média histórica de 11,53%; 9,80% com IR de 15%, acrescida de bônus pelo
            risco. É uma referência da planilha, sem atualização automática. Escolha a taxa de
            desconto do cenário.
          </p>
        </details>
      </section>
      <section className="result-panel" aria-label="Realidade projetada">
        <div className="panel-heading">
          <h2>Realidade projetada</h2>
        </div>
        <div className="estimated-price">
          <span>Preço por ação</span>
          <strong data-testid="estimated-price">{money(result.pricePerShare)}</strong>
        </div>
        <div className="data-row">
          <span>{shareLabel}</span>
          <strong>{number(result.shares ?? shares?.value, 0)}</strong>
        </div>
        <div className="data-row">
          <span>Market cap</span>
          <strong>{money(result.companyValue)}</strong>
        </div>
        <div className="indicator-row" title="(Preço projetado − preço atual) / preço projetado">
          <span>Upside/Downside</span>
          <strong
            className={
              result.indicator && decimal(result.indicator).lt(0) ? "negative" : "positive"
            }
          >
            {percent(result.indicator)}
          </strong>
        </div>
      </section>
      <div className="save-actions">
        <Button className="w-full" disabled={!canSave} onClick={onSave}>
          <Save />
          Salvar análise
        </Button>
        {!saved && (
          <Button variant="ghost" size="sm" disabled={loading} onClick={onRestore}>
            <RotateCcw />
            Restaurar
          </Button>
        )}
      </div>
    </aside>
  );
}

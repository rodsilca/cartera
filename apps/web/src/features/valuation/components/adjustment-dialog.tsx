"use client";

import { useState } from "react";
import { PencilLine } from "lucide-react";
import { Dialog, DialogContent, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { decimal, normalizeDecimal } from "@carteira/valuation/decimal";
import { number, editableNumber } from "@/lib/format";
import type { AdjustableField, ManualAdjustment } from "@carteira/contracts/market-data";
import type { AnalysisSnapshot } from "@carteira/contracts/analyses";
import { effectiveObservation, officialObservation } from "@carteira/valuation/resolve-input";

export const fieldNames: Record<AdjustableField, string> = {
  profit: "Lucro-base",
  payout: "Payout anual",
  roe: "ROE anual",
  issued: "Ações emitidas",
  treasury: "Ações em tesouraria",
  net: "Ações excluindo tesouraria",
  quote: "Cotação",
};

export function AdjustmentDialog({
  field,
  snapshot,
  onApply,
  onRemove,
  onClose,
}: {
  field: AdjustableField | null;
  snapshot: AnalysisSnapshot;
  onApply: (field: AdjustableField, value: ManualAdjustment) => void;
  onRemove: (field: AdjustableField) => void;
  onClose: () => void;
}) {
  return (
    <Dialog
      open={field != null}
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <DialogContent>
        {field && (
          <AdjustmentForm
            key={field}
            field={field}
            snapshot={snapshot}
            onApply={onApply}
            onRemove={onRemove}
            onClose={onClose}
          />
        )}
      </DialogContent>
    </Dialog>
  );
}

function AdjustmentForm({
  field,
  snapshot,
  onApply,
  onRemove,
  onClose,
}: {
  field: AdjustableField;
  snapshot: AnalysisSnapshot;
  onApply: (field: AdjustableField, value: ManualAdjustment) => void;
  onRemove: (field: AdjustableField) => void;
  onClose: () => void;
}) {
  const effective = effectiveObservation(snapshot, field);
  const official = officialObservation(snapshot, field);
  const previous = snapshot.adjustments[field];
  const ratio = field === "payout" || field === "roe";
  const [value, setValue] = useState(
    effective
      ? editableNumber(ratio ? decimal(effective.value).times(100).toFixed() : effective.value)
      : "",
  );
  const [source, setSource] = useState(previous?.source ?? "");
  const [url, setUrl] = useState(previous?.url ?? "");
  const [criterion, setCriterion] = useState(previous?.criterion ?? "");
  const annual = ["profit", "payout", "roe"].includes(field);
  const [period, setPeriod] = useState(
    annual
      ? String(snapshot.baseYear)
      : field === "quote" && effective && Number.isFinite(Date.parse(effective.period))
        ? new Date(Date.parse(effective.period) - 4 * 60 * 60 * 1000).toISOString().slice(0, 16)
        : (effective?.period ?? ""),
  );
  const [error, setError] = useState("");

  function apply(event: React.FormEvent) {
    event.preventDefault();
    const parsed = normalizeDecimal(value);
    if (parsed == null) {
      setError("Informe um número válido, como 13,93.");
      return;
    }
    if (source.trim().length < 2 || criterion.trim().length < 3) {
      setError("Informe a fonte e o critério do valor utilizado.");
      return;
    }
    try {
      if (!["http:", "https:"].includes(new URL(url).protocol)) throw Error();
    } catch {
      setError("Informe a URL http ou https da fonte.");
      return;
    }
    let normalizedPeriod = period;
    if (field === "quote") {
      const date = new Date(period.length === 16 ? `${period}:00-04:00` : period);
      if (!Number.isFinite(date.getTime()) || date.getTime() > Date.now() + 300000) {
        setError("Informe data e horário válidos para a cotação, no fuso de Manaus.");
        return;
      }
      normalizedPeriod = date.toISOString();
    } else if (
      !annual &&
      (!/^\d{4}-\d{2}-\d{2}$/.test(period) || !Number.isFinite(Date.parse(period)))
    ) {
      setError("Informe a data de referência das ações.");
      return;
    }
    if (
      ["issued", "treasury", "net"].includes(field) &&
      (!decimal(parsed).isInteger() || decimal(parsed).lt(0))
    ) {
      setError("A quantidade de ações deve ser inteira e não negativa.");
      return;
    }
    onApply(field, {
      value: ratio ? decimal(parsed).div(100).toFixed() : parsed,
      source: source.trim(),
      url,
      period: normalizedPeriod,
      criterion: criterion.trim(),
      unit: ratio ? "ratio" : ["issued", "treasury", "net"].includes(field) ? "shares" : "BRL",
      fetchedAt: new Date().toISOString(),
      version: "manual-v1",
      original: official,
    });
    onClose();
  }

  return (
    <form onSubmit={apply} className="space-y-4">
      <DialogTitle className="text-xl font-semibold flex items-center gap-2">
        <PencilLine size={19} />
        {fieldNames[field]}
      </DialogTitle>
      <DialogDescription className="text-sm text-muted-foreground">
        Registre a origem do ajuste. O dado oficial permanece preservado.
      </DialogDescription>
      {official && (
        <div className="notice">
          Oficial:{" "}
          {number(
            ratio ? decimal(official.value).times(100).toFixed() : official.value,
            ratio ? 2 : ["issued", "treasury", "net"].includes(field) ? 0 : 2,
          )}
          {ratio ? "%" : ""} · {official.period}
        </div>
      )}
      <label className="form-label">
        Valor {ratio ? "(%)" : ["issued", "treasury", "net"].includes(field) ? "(ações)" : "(R$)"}
        <Input
          value={value}
          onChange={(event) => setValue(event.target.value)}
          inputMode="decimal"
          required
        />
      </label>
      <label className="form-label">
        {annual
          ? "Exercício anual"
          : field === "quote"
            ? "Horário da cotação em Manaus"
            : "Data do capital"}
        <Input
          type={annual ? "text" : field === "quote" ? "datetime-local" : "date"}
          value={period}
          onChange={(event) => setPeriod(event.target.value)}
          readOnly={annual}
          required
        />
      </label>
      <label className="form-label">
        Fonte
        <Input
          value={source}
          onChange={(event) => setSource(event.target.value)}
          placeholder="Ex.: Relatório anual da empresa"
          required
        />
      </label>
      <label className="form-label">
        Link da fonte
        <Input
          type="url"
          value={url}
          onChange={(event) => setUrl(event.target.value)}
          placeholder="https://…"
          required
        />
      </label>
      <label className="form-label">
        Critério ou motivo do ajuste
        <textarea
          className="text-area"
          value={criterion}
          onChange={(event) => setCriterion(event.target.value)}
          placeholder={
            field === "payout"
              ? "Bruto ou líquido? Sobre lucro contábil ou recorrente?"
              : field === "roe"
                ? "ROE ou ROAE? Lucro contábil ou recorrente?"
                : "Descreva o dado e eventual ajuste"
          }
          required
        />
      </label>
      {error && (
        <p className="error-text" role="alert">
          {error}
        </p>
      )}
      <div className="flex flex-wrap justify-end gap-2">
        {previous && (
          <Button
            variant="ghost"
            type="button"
            onClick={() => {
              onRemove(field);
              onClose();
            }}
          >
            Usar dado oficial
          </Button>
        )}
        <Button type="submit">Aplicar ajuste</Button>
      </div>
    </form>
  );
}

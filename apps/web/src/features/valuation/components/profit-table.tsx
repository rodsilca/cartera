"use client";

import { useEffect, useRef, useState } from "react";
import { Popover } from "radix-ui";
import { Infinity, PenLine } from "lucide-react";
import {
  Table,
  TableHeader,
  TableBody,
  TableRow,
  TableHead,
  TableCell,
} from "@/components/ui/table";
import { money, percent, number, editableNumber } from "@/lib/format";
import { decimal, normalizeDecimal } from "@carteira/valuation/decimal";
import type { AnalysisSnapshot, Assumptions } from "@carteira/contracts/analyses";
import type { Observation } from "@carteira/contracts/market-data";
import { annualProfitChange, type ValuationResult } from "@carteira/valuation/model";
import { effectiveObservation } from "@carteira/valuation/resolve-input";

export function ProfitTable({
  snapshot,
  result,
  loading,
  locked,
  onProjectionChange,
  onAssumptionChange,
  onHistoricalChange,
}: {
  snapshot: AnalysisSnapshot;
  result: ValuationResult;
  loading: boolean;
  locked: boolean;
  onProjectionChange: (index: number, field: "profit" | "growth", value: string | null) => void;
  onAssumptionChange: (field: keyof Assumptions, value: string | null) => void;
  onHistoricalChange: (year: number, value: string | null) => void;
}) {
  const { profits } = snapshot.market;
  const base = effectiveObservation(snapshot, "profit");
  const history: { year: number; profit: Observation | null }[] = [...profits];
  for (let year = snapshot.market.coverage.firstYear; year <= snapshot.baseYear; year++) {
    if (!history.some((item) => item.year === year)) history.push({ year, profit: null });
  }
  for (const [year, profit] of Object.entries(snapshot.historyAdjustments ?? {})) {
    if (!history.some((item) => item.year === Number(year)))
      history.push({ year: Number(year), profit });
  }
  if (!history.some((item) => item.year === snapshot.baseYear))
    history.push({ year: snapshot.baseYear, profit: base });
  history.sort((a, b) => a.year - b.year);
  return (
    <section className="financial-table" aria-label="Histórico e projeções">
      <div className="section-heading">
        <div>
          <h2>Lucros, ano a ano</h2>
          <p>Lucro consolidado total, em reais</p>
        </div>
        <span className="legend">
          <span className="legend-dot" />
          Histórico
          <span className="legend-dot future" />
          Projeção
        </span>
      </div>
      <Table>
        <colgroup>
          <col className="year-column" />
          <col className="profit-column" />
          <col className="growth-column" />
          <col className="present-value-column" />
        </colgroup>
        <TableHeader>
          <TableRow>
            <TableHead>Exercício</TableHead>
            <TableHead className="text-right">Lucro líquido</TableHead>
            <TableHead className="text-right">Crescimento</TableHead>
            <TableHead className="text-right">Valor presente</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {history.map((item, index) => {
            const used =
              snapshot.historyAdjustments?.[String(item.year)] ??
              (item.year === snapshot.baseYear && base ? base : item.profit);
            const previous = history[index - 1];
            const change = used
              ? annualProfitChange(
                  used.value,
                  previous
                    ? ((snapshot.historyAdjustments?.[String(previous.year)] ?? previous.profit)
                        ?.value ?? null)
                    : null,
                  previous?.year === item.year - 1,
                )
              : null;
            return (
              <TableRow
                key={item.year}
                className={item.year === snapshot.baseYear ? "base-row" : ""}
              >
                <TableCell>
                  <span className="year-label">{item.year}</span>
                  {item.profit?.revised && (
                    <span className="revision-dot" title="Dado ou documento reapresentado" />
                  )}
                </TableCell>
                <TableCell className="text-right" title={used?.criterion}>
                  <EditableCell
                    label={`Lucro líquido ${item.year}`}
                    value={used?.value ?? null}
                    disabled={loading || locked}
                    onChange={(value) => onHistoricalChange(item.year, value)}
                  />
                  {item.year === snapshot.baseYear && snapshot.adjustments.profit && (
                    <span className="manual-marker">Ajustado</span>
                  )}
                </TableCell>
                <TableCell
                  className={`text-right ${change == null ? "muted" : decimal(change).lt(0) ? "negative" : "positive"}`}
                >
                  {change == null ? "—" : `${decimal(change).gte(0) ? "+" : ""}${percent(change)}`}
                </TableCell>
                <TableCell className="text-right muted">—</TableCell>
              </TableRow>
            );
          })}
          {[1, 2, 3].map((offset) => {
            const item = result.projections[offset - 1];
            return (
              <TableRow
                key={offset}
                className={`projection-row ${offset === 1 ? "projection-start" : ""}`}
              >
                <TableCell>
                  <span className="year-label">{snapshot.baseYear + offset}</span>
                  <span className="projection-label">Projetado</span>
                </TableCell>
                <TableCell className="text-right font-medium">
                  <ProjectedProfitCell
                    year={snapshot.baseYear + offset}
                    value={snapshot.projections?.[offset - 1]?.profit ?? item?.profit ?? null}
                    manual={snapshot.projections?.[offset - 1]?.profit != null}
                    disabled={loading || locked}
                    onChange={(value) => onProjectionChange(offset - 1, "profit", value)}
                  />
                </TableCell>
                <TableCell className="text-right">
                  <EditableCell
                    label={`Crescimento projetado ${snapshot.baseYear + offset}`}
                    value={
                      snapshot.projections?.[offset - 1]?.growth ??
                      item?.growth ??
                      result.appliedGrowth
                    }
                    ratio
                    disabled={loading || locked}
                    onChange={(value) => onProjectionChange(offset - 1, "growth", value)}
                  />
                </TableCell>
                <TableCell className="text-right font-medium" title={money(item?.presentValue)}>
                  {money(item?.presentValue)}
                </TableCell>
              </TableRow>
            );
          })}
          <TableRow className="terminal-row">
            <TableCell>
              <span className="flex items-center gap-2">
                <Infinity size={16} />
                Perpetuidade
              </span>
              <small>Ao final do 3º ano</small>
            </TableCell>
            <TableCell className="text-right" title={money(result.terminalValue)}>
              {money(result.terminalValue)}
            </TableCell>
            <TableCell className="text-right">
              <EditableCell
                label="Crescimento perpétuo"
                value={snapshot.assumptions.perpetualGrowth}
                ratio
                disabled={loading || locked}
                onChange={(value) => onAssumptionChange("perpetualGrowth", value)}
              />
            </TableCell>
            <TableCell className="text-right" title={money(result.terminalPresentValue)}>
              {money(result.terminalPresentValue)}
            </TableCell>
          </TableRow>
          <TableRow className="total-row">
            <TableCell colSpan={3}>Valor estimado da empresa</TableCell>
            <TableCell
              className="text-right"
              data-testid="company-value"
              title={money(result.companyValue)}
            >
              {money(result.companyValue)}
            </TableCell>
          </TableRow>
        </TableBody>
      </Table>
      <div className="table-note">
        <span className="cell-help">
          <PenLine size={13} aria-hidden="true" />
          Lucro digitado substitui a fórmula da linha. A taxa permanece registrada; limpe o lucro
          para calculá-lo pela taxa.
        </span>
        {result.appliedGrowth && (
          <span>
            Crescimento de referência: {number(decimal(result.appliedGrowth).times(100).toFixed())}%
            a.a.
          </span>
        )}
      </div>
    </section>
  );
}

function ProjectedProfitCell({
  year,
  value,
  manual,
  disabled,
  onChange,
}: {
  year: number;
  value: string | null;
  manual: boolean;
  disabled: boolean;
  onChange: (value: string | null) => void;
}) {
  const [helpOpen, setHelpOpen] = useState(false);
  const cellRef = useRef<HTMLDivElement>(null);
  return (
    <div className="projected-profit-cell" ref={cellRef}>
      <EditableCell
        label={`Lucro projetado ${year}`}
        value={value}
        disabled={disabled}
        onChange={onChange}
      />
      {manual && (
        <Popover.Root open={helpOpen} onOpenChange={setHelpOpen}>
          <Popover.Trigger asChild>
            <button
              type="button"
              className="manual-profit-badge"
              aria-label={`Lucro de ${year} informado manualmente`}
              onMouseEnter={() => setHelpOpen(true)}
              onFocus={() => setHelpOpen(true)}
              onClick={(event) => {
                event.preventDefault();
                setHelpOpen(true);
              }}
            >
              Manual
            </button>
          </Popover.Trigger>
          <Popover.Portal>
            <Popover.Content
              className="manual-profit-help"
              side="bottom"
              align="end"
              sideOffset={8}
              aria-label={`Lucro manual de ${year}`}
              onOpenAutoFocus={(event) => event.preventDefault()}
              onCloseAutoFocus={(event) => {
                if (!manual) {
                  event.preventDefault();
                  cellRef.current?.querySelector("input")?.focus();
                }
              }}
            >
              <p>Valor informado por você. A taxa de crescimento não altera este lucro.</p>
              {!disabled && (
                <button
                  type="button"
                  className="use-profit-formula"
                  onClick={() => {
                    setHelpOpen(false);
                    cellRef.current?.querySelector("input")?.focus();
                    onChange(null);
                  }}
                >
                  Usar fórmula
                </button>
              )}
            </Popover.Content>
          </Popover.Portal>
        </Popover.Root>
      )}
    </div>
  );
}

export function EditableCell({
  label,
  value,
  ratio = false,
  disabled,
  onChange,
}: {
  label: string;
  value: string | null;
  ratio?: boolean;
  disabled: boolean;
  onChange: (value: string | null) => void;
}) {
  const raw =
    value == null ? "" : editableNumber(ratio ? decimal(value).times(100).toFixed() : value);
  const rounded =
    value == null
      ? ""
      : (ratio ? decimal(value).times(100) : decimal(value)).toFixed(2).replace(".", ",");
  const formatInput = (input: string) =>
    ratio
      ? input
      : input.replace(/^-?\d+/, (integer) => integer.replace(/\B(?=(\d{3})+(?!\d))/g, "."));
  const display = formatInput(rounded);
  const [text, setText] = useState(display);
  const [editing, setEditing] = useState(false);
  const parsedText =
    !ratio && /^-?\d{1,3}(\.\d{3})+$/.test(text.trim()) ? text.replaceAll(".", "") : text;
  const invalid = text.trim() !== "" && normalizeDecimal(parsedText) == null;
  useEffect(() => {
    if (!editing) setText(display);
  }, [display, editing]);
  return (
    <span className="inline-projection">
      <input
        aria-label={label}
        title={`${label}: ${display || "Não informado"}${ratio && display ? "%" : ""}`}
        inputMode="decimal"
        value={text}
        disabled={disabled}
        aria-invalid={invalid}
        onFocus={() => {
          setEditing(true);
          setText(formatInput(raw));
        }}
        onChange={(event) => setText(event.target.value)}
        onBlur={() => {
          setEditing(false);
          if (invalid) {
            setText(display);
            return;
          }
          const parsed = normalizeDecimal(parsedText);
          const next = parsed == null ? null : ratio ? decimal(parsed).div(100).toFixed() : parsed;
          if (next !== value) onChange(next);
        }}
        onKeyDown={(event) => {
          if (event.key === "Enter") event.currentTarget.blur();
        }}
      />
      {ratio && <span>%</span>}
    </span>
  );
}

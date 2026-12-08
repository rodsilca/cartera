"use client";

import Link from "next/link";
import { Plus, PencilLine, ArrowDownRight, ChartNoAxesCombined } from "lucide-react";
import {
  assetTypeLabels,
  type PortfolioSection,
  type PortfolioPosition,
} from "@carteira/contracts/portfolio";
import { decimal } from "@carteira/valuation/decimal";
import { Button } from "@/components/ui/button";
import {
  Table,
  TableHeader,
  TableBody,
  TableRow,
  TableHead,
  TableCell,
} from "@/components/ui/table";
import { money, number, percent, dateTime } from "@/lib/format";

export function observationDate(period: string) {
  return /^\d{4}-\d{2}-\d{2}$/.test(period)
    ? period.split("-").reverse().join("/")
    : dateTime(period);
}

export function differenceClass(value: string | null | undefined) {
  return value == null || decimal(value).isZero()
    ? "muted"
    : decimal(value).lt(0)
      ? "negative"
      : "positive";
}

export function PortfolioAssetSection({
  section,
  onAdd,
  onEdit,
  onRemove,
}: {
  section: PortfolioSection;
  onAdd: () => void;
  onEdit: (position: PortfolioPosition) => void;
  onRemove: (position: PortfolioPosition) => void;
}) {
  const { assetType, rows } = section;
  const manual = assetType === "fixed_income";
  const label = assetTypeLabels[assetType];
  return (
    <section className="portfolio-asset-section" aria-labelledby={`portfolio-${assetType}`}>
      <div className="portfolio-section-heading">
        <div>
          <h2 id={`portfolio-${assetType}`}>
            {label}
            <span>{rows.length}</span>
          </h2>
          {assetType === "treasury" && <p>Preço unitário de resgate · atualização diária</p>}
          {manual && <p>Saldos informados por você</p>}
        </div>
        <div className="portfolio-section-actions">
          {rows.length > 0 && (
            <div className="portfolio-section-total">
              <span>{section.missing ? "Subtotal conhecido" : "Valor atual"}</span>
              <strong>{money(section.missing ? section.knownCurrent : section.current)}</strong>
            </div>
          )}
          <Button variant="outline" size="sm" onClick={onAdd} aria-label={`Adicionar em ${label}`}>
            <Plus />
            Adicionar
          </Button>
        </div>
      </div>
      {!rows.length ? (
        <div className="portfolio-section-empty">
          Nenhum investimento em {label.toLocaleLowerCase("pt-BR")}.
        </div>
      ) : (
        <div className="positions-table">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{manual ? "Investimento" : "Ativo"}</TableHead>
                {!manual && <TableHead className="text-right">Quantidade</TableHead>}
                {!manual && <TableHead className="text-right">Preço médio</TableHead>}
                <TableHead className="text-right">Investido</TableHead>
                {!manual && (
                  <TableHead className="text-right">
                    {assetType === "treasury" ? "PU de resgate" : "Cotação"}
                  </TableHead>
                )}
                <TableHead className="text-right">
                  {manual ? "Saldo informado" : "Valor atual"}
                </TableHead>
                <TableHead className="text-right">Diferença</TableHead>
                <TableHead>
                  <span className="sr-only">Ações</span>
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((row) => (
                <TableRow key={row.ticker}>
                  <TableCell className="portfolio-asset-name">
                    {assetType === "stock" ? (
                      <Link className="ticker-link" href={`/valuation?ticker=${row.ticker}`}>
                        {row.ticker}
                      </Link>
                    ) : (
                      <strong>{assetType === "treasury" || manual ? row.name : row.ticker}</strong>
                    )}
                    {assetType !== "treasury" && !manual && (
                      <small className="block muted">{row.name}</small>
                    )}
                    {manual && row.maturityDate && (
                      <small className="block muted">
                        Vence em {observationDate(row.maturityDate)}
                      </small>
                    )}
                  </TableCell>
                  {!manual && (
                    <TableCell className="text-right">
                      {number(row.quantity, assetType === "treasury" ? 2 : 0)}
                    </TableCell>
                  )}
                  {!manual && (
                    <TableCell className="text-right">{money(row.averagePrice)}</TableCell>
                  )}
                  <TableCell className="text-right">{money(row.invested)}</TableCell>
                  {!manual && (
                    <TableCell
                      className="text-right"
                      title={row.quote ? `${row.quote.source}: ${row.quote.criterion}` : undefined}
                    >
                      {money(row.quote?.value)}
                      <small className={`block ${row.stale ? "warning-text" : "muted"}`}>
                        {row.quote
                          ? `${row.stale ? "Antiga · " : ""}${observationDate(row.quote.period)}`
                          : "Pendente"}
                      </small>
                    </TableCell>
                  )}
                  <TableCell className="text-right">
                    {money(row.current)}
                    {manual && (
                      <small className="block muted">
                        {row.quote
                          ? `Manual · ${observationDate(row.quote.period)}`
                          : "Saldo pendente"}
                      </small>
                    )}
                  </TableCell>
                  <TableCell className={`text-right ${differenceClass(row.difference)}`}>
                    {money(row.difference)}
                    <small className="block">{percent(row.differencePercent)}</small>
                  </TableCell>
                  <TableCell>
                    <div className="flex justify-end gap-1">
                      {assetType === "stock" && (
                        <Button asChild variant="outline" size="sm">
                          <Link
                            href={`/valuation?ticker=${row.ticker}`}
                            aria-label={`Fazer valuation de ${row.ticker}`}
                          >
                            <ChartNoAxesCombined />
                            Valuation
                          </Link>
                        </Button>
                      )}
                      <Button
                        variant="ghost"
                        size="icon"
                        aria-label={`Editar saldo inicial de ${manual || assetType === "treasury" ? row.name : row.ticker}`}
                        onClick={() => onEdit(row)}
                      >
                        <PencilLine />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        aria-label={`Registrar venda de ${manual || assetType === "treasury" ? row.name : row.ticker}`}
                        onClick={() => onRemove(row)}
                      >
                        <ArrowDownRight />
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}
    </section>
  );
}

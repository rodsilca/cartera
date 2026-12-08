import { Database, ExternalLink, PencilLine } from "lucide-react";
import { Button } from "@/components/ui/button";
import { dateTime, number, percent } from "@/lib/format";
import {
  adjustableFields,
  type AdjustableField,
  type Observation,
} from "@carteira/contracts/market-data";
import type { AnalysisSnapshot } from "@carteira/contracts/analyses";
import { effectiveObservation } from "@carteira/valuation/resolve-input";
import { fieldNames } from "./adjustment-dialog";

export function SourcePanel({
  snapshot,
  locked,
  onEdit,
}: {
  snapshot: AnalysisSnapshot;
  locked: boolean;
  onEdit: (field: AdjustableField) => void;
}) {
  return (
    <section className="sources-panel">
      <details>
        <summary>
          <span>
            <Database size={17} />
            Fontes e dados utilizados
          </span>
          <span className="muted text-xs">Períodos, versões e ajustes</span>
        </summary>
        <div className="sources-content">
          <p className="muted text-sm">
            CVM {snapshot.market.security.cvmCode ?? "pendente"} · CNPJ{" "}
            {snapshot.market.security.cnpj ?? "pendente"}. O valor é distribuído igualmente entre
            todas as ações consideradas, sem ajuste de direitos econômicos de ON e PN.
          </p>
          <div className="coverage-note">
            Catálogo integrado: BBDC3, BBDC4, PETR3, PETR4, VALE3, ITUB3 e ITUB4. Busca de DFP:{" "}
            {snapshot.market.coverage.firstYear}–{snapshot.market.coverage.lastYear}. Somente
            exercícios anuais encerrados e divulgados são usados; lacunas não são preenchidas com
            zero. ROE e payout exigem fonte anual da empresa quando ausentes.
          </div>
          {adjustableFields.map((field) => {
            const observation = effectiveObservation(snapshot, field);
            const adjustment = snapshot.adjustments[field];
            return (
              <div className="source-row" key={field}>
                <div className="source-row-heading">
                  <h3>
                    {fieldNames[field]}
                    {adjustment && <span className="manual-marker">Manual</span>}
                  </h3>
                  {!locked && (
                    <Button size="sm" variant="ghost" onClick={() => onEdit(field)}>
                      <PencilLine />
                      {observation ? "Ajustar" : "Informar"}
                    </Button>
                  )}
                </div>
                {observation ? (
                  <>
                    <ObservationDetails observation={observation} />
                    {adjustment && (
                      <div className="original-data">
                        <span>Dado oficial preservado</span>
                        {adjustment.original ? (
                          <ObservationDetails observation={adjustment.original} />
                        ) : (
                          <p>Não disponível no momento do ajuste.</p>
                        )}
                      </div>
                    )}
                  </>
                ) : (
                  <p className="muted text-sm">
                    Dado ausente. Informe valor, fonte e critério para usá-lo na análise.
                  </p>
                )}
              </div>
            );
          })}
          <details className="history-sources">
            <summary>Fontes de cada exercício histórico</summary>
            {snapshot.market.profits.map(({ year, profit }) => (
              <div className="source-row" key={year}>
                <h3>
                  {year}
                  {profit.revised && <span className="small-tag">Reapresentado</span>}
                </h3>
                <ObservationDetails
                  observation={snapshot.historyAdjustments?.[String(year)] ?? profit}
                />
                {snapshot.historyAdjustments?.[String(year)] && (
                  <div className="original-data">
                    <span>Original preservado</span>
                    <ObservationDetails observation={profit} />
                  </div>
                )}
              </div>
            ))}
          </details>
        </div>
      </details>
    </section>
  );
}

function ObservationDetails({ observation }: { observation: Observation }) {
  return (
    <div className="observation-details">
      <div>
        <strong>
          {observation.unit === "ratio"
            ? percent(observation.value)
            : number(observation.value, observation.unit === "shares" ? 0 : 2)}
        </strong>
        <span>
          {observation.unit === "BRL"
            ? "Reais"
            : observation.unit === "shares"
              ? "Ações"
              : "Percentual"}
        </span>
        <span>Período: {observation.period}</span>
      </div>
      <a href={observation.url} target="_blank" rel="noreferrer">
        {observation.source}
        <ExternalLink size={12} />
      </a>
      <p>{observation.criterion}</p>
      <small>
        {observation.version} · Coleta: {dateTime(observation.fetchedAt)}
        {observation.revised ? " · Documento ou valor reapresentado" : ""}
      </small>
    </div>
  );
}

"use client";
import { useEffect, useId, useState } from "react";
import {
  assetTypes,
  assetTypeLabels,
  type AssetType,
  type Portfolio,
  type PortfolioAsset,
  type PortfolioPosition,
  type PortfolioEntry,
} from "@carteira/contracts/portfolio";
import { decimal, normalizeDecimal } from "@carteira/valuation/decimal";
import { apiRequest } from "@/lib/api-client";
import { editableNumber, money } from "@/lib/format";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogTitle, DialogDescription } from "@/components/ui/dialog";
type Props = {
  position?: PortfolioPosition | null;
  entry?: PortfolioEntry;
  initialType: AssetType;
  initialSide?: "buy" | "sell";
  knownAssets: PortfolioAsset[];
  onClose: () => void;
  onSaved: (portfolio: Portfolio) => void;
};
function localToday() {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "America/Manaus" }).format(new Date());
}
export function EntryDialog({
  position,
  entry,
  initialType,
  initialSide = "buy",
  knownAssets,
  onClose,
  onSaved,
}: Props) {
  const lockedAsset = entry ? knownAssets.find((asset) => asset.ticker === entry.ticker) : null;
  const [side, setSide] = useState<"buy" | "sell">(entry?.side ?? initialSide);
  const [date, setDate] = useState(entry?.date ?? localToday());
  const [costs, setCosts] = useState(entry ? editableNumber(entry.costs) : "");
  const [referenceBalance, setReferenceBalance] = useState(
    entry?.referenceBalance ?? position?.current ?? "",
  );
  const [assetType, setAssetType] = useState<AssetType>(
    lockedAsset?.assetType ?? position?.assetType ?? initialType,
  );
  const [ticker, setTicker] = useState(entry?.ticker ?? position?.ticker ?? "");
  const [query, setQuery] = useState(lockedAsset?.name ?? position?.ticker ?? "");
  const [assets, setAssets] = useState<PortfolioAsset[]>([]);
  const [searching, setSearching] = useState(false);
  const [searchError, setSearchError] = useState("");
  const [retry, setRetry] = useState(0);
  const [quantity, setQuantity] = useState(
    entry
      ? editableNumber(entry.quantity)
      : initialSide === "sell" && position
        ? editableNumber(position.quantity)
        : "1",
  );
  const [averagePrice, setAveragePrice] = useState(entry ? editableNumber(entry.price) : "");
  const [name, setName] = useState(lockedAsset?.name ?? position?.name ?? "");
  const [maturityDate, setMaturityDate] = useState(position?.maturityDate ?? "");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const manual = assetType === "fixed_income";
  const suggestionId = useId();
  const [suggestionsOpen, setSuggestionsOpen] = useState(false);
  const [activeSuggestion, setActiveSuggestion] = useState(0);
  function selectAsset(asset: PortfolioAsset) {
    setTicker(asset.ticker);
    setQuery(asset.assetType === "treasury" ? asset.name : asset.ticker);
    setSuggestionsOpen(false);
  }
  useEffect(() => {
    if (entry || manual || ticker || (assetType !== "treasury" && !query.trim())) return;
    const local = knownAssets.filter(
      (asset) =>
        asset.assetType === assetType &&
        `${asset.ticker} ${asset.name}`
          .toLocaleLowerCase("pt-BR")
          .includes(query.toLocaleLowerCase("pt-BR")),
    );
    setAssets(local);
    const controller = new AbortController();
    setSearching(true);
    setSearchError("");
    const timeout = setTimeout(() => {
      apiRequest<PortfolioAsset[]>(
        `/api/portfolio/assets?type=${assetType}&q=${encodeURIComponent(query.trim())}`,
        { signal: controller.signal },
      )
        .then((items) => {
          if (!controller.signal.aborted) {
            setAssets([
              ...local,
              ...items.filter((item) => !local.some((asset) => asset.ticker === item.ticker)),
            ]);
            setActiveSuggestion(0);
          }
        })
        .catch((cause) => {
          if (!controller.signal.aborted)
            setSearchError(
              local.length ? "" : cause instanceof Error ? cause.message : "Busca indisponível.",
            );
        })
        .finally(() => {
          if (!controller.signal.aborted) setSearching(false);
        });
    }, 300);
    return () => {
      controller.abort();
      clearTimeout(timeout);
    };
  }, [assetType, query, entry, manual, retry, ticker]);
  async function save(event: React.FormEvent) {
    event.preventDefault();
    setError("");
    if (!manual && !ticker) {
      setError("Busque e selecione um ativo.");
      return;
    }
    const average = normalizeDecimal(averagePrice);
    const normalizedQuantity = manual ? "1" : normalizeDecimal(quantity);
    if (average === null || normalizedQuantity === null) {
      setError("Confira os valores informados.");
      return;
    }
    setBusy(true);
    try {
      const portfolio = await apiRequest<Portfolio>("/api/portfolio/entries", {
        method: entry ? "PUT" : "POST",
        body: JSON.stringify({
          id: entry?.id,
          side,
          date,
          costs: normalizeDecimal(costs || "0"),
          referenceBalance:
            manual && side === "sell" ? normalizeDecimal(referenceBalance) : undefined,
          ticker: ticker || undefined,
          assetType,
          quantity: normalizedQuantity,
          price: average,
          ...(manual ? { name, maturityDate: maturityDate || null } : {}),
        }),
      });
      onSaved(portfolio);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Não foi possível salvar a posição.");
    } finally {
      setBusy(false);
    }
  }
  const unitPrice = normalizeDecimal(averagePrice);
  const units = manual ? "1" : normalizeDecimal(quantity);
  const fees = normalizeDecimal(costs || "0");
  const total =
    unitPrice && units && fees
      ? decimal(unitPrice)
          .times(units)
          .plus(decimal(fees).times(side === "buy" ? 1 : -1))
          .toFixed()
      : null;
  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open && !busy) onClose();
      }}
    >
      <DialogContent
        className="entry-dialog"
        onEscapeKeyDown={(event) => {
          if (suggestionsOpen && !ticker) {
            event.preventDefault();
            setSuggestionsOpen(false);
          }
        }}
      >
        <form onSubmit={save} className="space-y-4">
          <DialogTitle className="text-xl font-semibold">
            {entry ? "Editar lançamento" : "Adicionar lançamento"}
          </DialogTitle>
          <DialogDescription>
            {manual
              ? "Registre um aporte ou resgate. O saldo manual é atualizado separadamente."
              : "Registre a operação para atualizar sua posição e manter o histórico."}
          </DialogDescription>
          <div className="entry-side" role="group" aria-label="Tipo de operação">
            <Button
              type="button"
              variant={side === "buy" ? "secondary" : "ghost"}
              aria-pressed={side === "buy"}
              onClick={() => setSide("buy")}
            >
              Compra{manual ? " / Aporte" : ""}
            </Button>
            <Button
              type="button"
              variant={side === "sell" ? "secondary" : "ghost"}
              aria-pressed={side === "sell"}
              onClick={() => setSide("sell")}
            >
              Venda{manual ? " / Resgate" : ""}
            </Button>
          </div>
          <div className="entry-fields">
            <label className="form-label">
              Tipo de ativo
              <select
                aria-label="Tipo de ativo"
                className="form-select"
                value={assetType}
                disabled={!!entry || busy}
                onChange={(event) => {
                  setAssetType(event.target.value as AssetType);
                  setTicker("");
                  setQuery("");
                  setAssets([]);
                  setSearchError("");
                  setSearching(false);
                  setError("");
                  setQuantity("");
                }}
              >
                {assetTypes.map((type) => (
                  <option key={type} value={type}>
                    {assetTypeLabels[type]}
                  </option>
                ))}
              </select>
            </label>
            {manual ? (
              <>
                {!entry && (
                  <label className="form-label">
                    Investimento existente
                    <select
                      className="form-select"
                      value={ticker}
                      onChange={(event) => {
                        setTicker(event.target.value);
                        setName(
                          knownAssets.find((asset) => asset.ticker === event.target.value)?.name ??
                            "",
                        );
                      }}
                    >
                      <option value="">Novo investimento</option>
                      {knownAssets
                        .filter((asset) => asset.assetType === "fixed_income")
                        .map((asset) => (
                          <option key={asset.ticker} value={asset.ticker}>
                            {asset.name}
                          </option>
                        ))}
                    </select>
                  </label>
                )}
                <>
                  <label className="form-label">
                    Nome do investimento
                    <Input
                      value={name}
                      onChange={(event) => setName(event.target.value)}
                      required
                      minLength={2}
                      maxLength={160}
                      disabled={busy}
                    />
                  </label>
                  <label className="form-label">
                    Vencimento (opcional)
                    <Input
                      type="date"
                      value={maturityDate}
                      onChange={(event) => setMaturityDate(event.target.value)}
                      disabled={busy}
                    />
                  </label>
                </>
              </>
            ) : entry ? (
              <div className="portfolio-selected-asset">
                <strong>{lockedAsset?.name ?? ticker}</strong>
                <span>
                  {assetType !== "treasury"
                    ? lockedAsset?.name
                    : "Preço unitário de resgate · atualização diária"}
                </span>
              </div>
            ) : (
              <>
                <div className="portfolio-asset-picker">
                  <label className="form-label">
                    Ativo
                    <Input
                      aria-label="Ativo"
                      role="combobox"
                      aria-autocomplete="list"
                      aria-expanded={suggestionsOpen && !ticker && !searchError}
                      aria-controls={suggestionId}
                      aria-activedescendant={
                        suggestionsOpen && assets[activeSuggestion]
                          ? `${suggestionId}-${activeSuggestion}`
                          : undefined
                      }
                      value={query}
                      placeholder={
                        assetType === "treasury" ? "Busque um título" : "Busque pelo ticker"
                      }
                      onFocus={() => {
                        if (!ticker) setSuggestionsOpen(true);
                      }}
                      onBlur={() => setSuggestionsOpen(false)}
                      onChange={(event) => {
                        setQuery(
                          assetType === "treasury"
                            ? event.target.value
                            : event.target.value.toUpperCase(),
                        );
                        setTicker("");
                        setAssets([]);
                        setSearchError("");
                        setSearching(false);
                        setActiveSuggestion(0);
                        setSuggestionsOpen(true);
                      }}
                      onKeyDown={(event) => {
                        if (event.key === "Escape" && suggestionsOpen) {
                          event.preventDefault();
                          event.stopPropagation();
                          setSuggestionsOpen(false);
                        } else if (event.key === "ArrowDown" || event.key === "ArrowUp") {
                          event.preventDefault();
                          setSuggestionsOpen(true);
                          setActiveSuggestion((current) =>
                            Math.max(
                              0,
                              Math.min(
                                assets.length - 1,
                                current + (event.key === "ArrowDown" ? 1 : -1),
                              ),
                            ),
                          );
                        } else if (event.key === "Enter" && suggestionsOpen && !ticker) {
                          event.preventDefault();
                          if (assets[activeSuggestion]) selectAsset(assets[activeSuggestion]);
                        }
                      }}
                      autoComplete="off"
                      disabled={busy}
                    />
                  </label>
                  {suggestionsOpen && !ticker && !searchError && (
                    <div
                      id={suggestionId}
                      role="listbox"
                      aria-label="Ativos encontrados"
                      className="portfolio-asset-suggestions"
                    >
                      {searching && !assets.length ? (
                        <p role="status">Buscando ativos…</p>
                      ) : assets.length ? (
                        assets.map((asset, index) => (
                          <button
                            type="button"
                            role="option"
                            id={`${suggestionId}-${index}`}
                            aria-selected={activeSuggestion === index}
                            tabIndex={-1}
                            key={asset.ticker}
                            ref={(element) => {
                              if (element && activeSuggestion === index)
                                element.scrollIntoView({ block: "nearest" });
                            }}
                            onMouseDown={(event) => event.preventDefault()}
                            onClick={() => selectAsset(asset)}
                          >
                            <strong>
                              {asset.assetType === "treasury" ? asset.name : asset.ticker}
                            </strong>
                            {asset.assetType !== "treasury" && <span>{asset.name}</span>}
                          </button>
                        ))
                      ) : (
                        <p>
                          {searchError
                            ? "Busca indisponível. Tente novamente."
                            : query.trim() || assetType === "treasury"
                              ? "Nenhum ativo encontrado."
                              : "Digite um ticker para buscar."}
                        </p>
                      )}
                    </div>
                  )}
                </div>
                <div aria-live="polite">
                  {searching && <p className="muted text-sm">Consultando ativos…</p>}
                  {searchError && (
                    <div className="error-text text-sm" role="alert">
                      {searchError}
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={() => {
                          setSuggestionsOpen(true);
                          setRetry((value) => value + 1);
                        }}
                      >
                        Tentar busca novamente
                      </Button>
                    </div>
                  )}
                </div>
              </>
            )}
            <label className="form-label">
              Data da transação
              <Input
                type="date"
                value={date}
                max={localToday()}
                onChange={(event) => setDate(event.target.value)}
                required
                disabled={busy}
              />
            </label>
            {!manual && (
              <label className="form-label">
                Quantidade
                <Input
                  aria-label="Quantidade"
                  inputMode={assetType === "treasury" ? "decimal" : "numeric"}
                  value={quantity}
                  onChange={(event) => setQuantity(event.target.value)}
                  required
                  disabled={busy}
                />
                {assetType === "treasury" && (
                  <span className="muted text-xs">Aceita frações de título, como 0,25.</span>
                )}
              </label>
            )}
            <label className="form-label">
              {manual ? "Valor do aporte / resgate (R$)" : "Preço unitário (R$)"}
              <Input
                inputMode="decimal"
                value={averagePrice}
                onChange={(event) => setAveragePrice(event.target.value)}
                required
                disabled={busy}
              />
            </label>
            <label className="form-label">
              Outros custos (R$) (opcional)
              <Input
                inputMode="decimal"
                value={costs}
                onChange={(event) => setCosts(event.target.value)}
                disabled={busy}
              />
            </label>
            {manual && side === "sell" && (
              <label className="form-label">
                Saldo antes do resgate (R$)
                <Input
                  inputMode="decimal"
                  value={referenceBalance}
                  onChange={(event) => setReferenceBalance(event.target.value)}
                  required
                  disabled={busy}
                />
                <span className="muted text-xs">
                  Usado para baixar proporcionalmente o custo do investimento.
                </span>
              </label>
            )}
          </div>
          <div className="entry-total">
            <span>{side === "buy" ? "Valor total" : "Valor líquido"}</span>
            <strong>{money(total)}</strong>
          </div>
          {error && (
            <p className="error-text" role="alert">
              {error}
            </p>
          )}
          <div className="flex justify-between gap-2">
            <Button type="button" variant="ghost" onClick={onClose} disabled={busy}>
              Cancelar
            </Button>
            <Button type="submit" disabled={busy || (!manual && !ticker)}>
              {busy ? "Salvando…" : entry ? "Salvar lançamento" : "Adicionar lançamento"}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}

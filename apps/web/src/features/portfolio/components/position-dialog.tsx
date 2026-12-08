"use client";
import { useEffect, useId, useState } from "react";
import {
  assetTypes,
  assetTypeLabels,
  type AssetType,
  type Portfolio,
  type PortfolioAsset,
  type PortfolioPosition,
} from "@carteira/contracts/portfolio";
import { normalizeDecimal } from "@carteira/valuation/decimal";
import { apiRequest } from "@/lib/api-client";
import { editableNumber } from "@/lib/format";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogTitle, DialogDescription } from "@/components/ui/dialog";
type Props = {
  position: PortfolioPosition | null;
  initialType: AssetType;
  existingTickers: string[];
  openingDate?: string;
  onClose: () => void;
  onSaved: (portfolio: Portfolio) => void;
};
function localToday() {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "America/Manaus" }).format(new Date());
}
export function PositionDialog({
  position,
  initialType,
  existingTickers,
  openingDate,
  onClose,
  onSaved,
}: Props) {
  const [assetType, setAssetType] = useState<AssetType>(position?.assetType ?? initialType);
  const [ticker, setTicker] = useState(position?.ticker ?? "");
  const [query, setQuery] = useState("");
  const [assets, setAssets] = useState<PortfolioAsset[]>([]);
  const [searching, setSearching] = useState(false);
  const [searchError, setSearchError] = useState("");
  const [retry, setRetry] = useState(0);
  const [quantity, setQuantity] = useState(position ? editableNumber(position.quantity) : "");
  const [averagePrice, setAveragePrice] = useState(
    position ? editableNumber(position.averagePrice) : "",
  );
  const [name, setName] = useState(position?.name ?? "");
  const [maturityDate, setMaturityDate] = useState(position?.maturityDate ?? "");
  const [currentValue, setCurrentValue] = useState(
    position?.quote ? editableNumber(position.quote.value) : "",
  );
  const [balanceDate, setBalanceDate] = useState(
    position?.quote?.period.slice(0, 10) ?? localToday(),
  );
  const [initialDate, setInitialDate] = useState(openingDate ?? localToday());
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
    if (position || manual || ticker || (assetType !== "treasury" && !query.trim())) return;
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
            setAssets(items);
            setActiveSuggestion(0);
          }
        })
        .catch((cause) => {
          if (!controller.signal.aborted)
            setSearchError(cause instanceof Error ? cause.message : "Busca indisponível.");
        })
        .finally(() => {
          if (!controller.signal.aborted) setSearching(false);
        });
    }, 300);
    return () => {
      controller.abort();
      clearTimeout(timeout);
    };
  }, [assetType, query, position, manual, retry, ticker]);
  async function save(event: React.FormEvent) {
    event.preventDefault();
    setError("");
    if (!manual && !ticker) {
      setError("Busque e selecione um ativo.");
      return;
    }
    if (!position && ticker && existingTickers.includes(ticker)) {
      setError("Este ativo já está na carteira. Use Editar posição para ajustar o total.");
      return;
    }
    const average = normalizeDecimal(averagePrice);
    const normalizedQuantity = manual ? "1" : normalizeDecimal(quantity);
    const balance = currentValue.trim() ? normalizeDecimal(currentValue) : null;
    if (
      average === null ||
      normalizedQuantity === null ||
      (manual && currentValue.trim() && balance === null)
    ) {
      setError("Confira os valores informados.");
      return;
    }
    setBusy(true);
    try {
      const portfolio = await apiRequest<Portfolio>("/api/portfolio", {
        method: "PUT",
        body: JSON.stringify({
          initialBalance: true,
          openingDate: initialDate,
          ticker: ticker || undefined,
          assetType,
          quantity: normalizedQuantity,
          averagePrice: average,
          ...(manual
            ? { name, maturityDate: maturityDate || null, currentValue: balance, balanceDate }
            : {}),
        }),
      });
      onSaved(portfolio);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Não foi possível salvar a posição.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open && !busy) onClose();
      }}
    >
      <DialogContent
        onEscapeKeyDown={(event) => {
          if (suggestionsOpen && !ticker) {
            event.preventDefault();
            setSuggestionsOpen(false);
          }
        }}
      >
        <form onSubmit={save} className="space-y-4">
          <DialogTitle className="text-xl font-semibold">
            {position ? "Saldo inicial e saldo manual" : "Adicionar posição"}
          </DialogTitle>
          <DialogDescription>
            {manual
              ? "Informe o valor aplicado e o saldo do seu banco ou corretora."
              : "Selecione o ativo e informe sua quantidade total e preço médio."}
          </DialogDescription>
          <label className="form-label">
            Data do saldo inicial
            <Input
              type="date"
              value={initialDate}
              max={localToday()}
              onChange={(event) => setInitialDate(event.target.value)}
              required
            />
          </label>
          <p className="muted text-sm">
            Correção do saldo inicial, anterior aos lançamentos. Não registra compra ou venda.
          </p>
          <label className="form-label">
            Tipo de ativo
            <select
              aria-label="Tipo de ativo"
              className="form-select"
              value={assetType}
              disabled={!!position || busy}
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
          ) : position ? (
            <div className="portfolio-selected-asset">
              <strong>{position.assetType === "treasury" ? position.name : position.ticker}</strong>
              <span>
                {position.assetType !== "treasury"
                  ? position.name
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
                    {searching ? (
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
            {manual ? "Valor aplicado (R$)" : "Preço médio (R$)"}
            <Input
              inputMode="decimal"
              value={averagePrice}
              onChange={(event) => setAveragePrice(event.target.value)}
              required
              disabled={busy}
            />
          </label>
          {manual && (
            <>
              <label className="form-label">
                Saldo atual (R$) (opcional)
                <Input
                  inputMode="decimal"
                  value={currentValue}
                  onChange={(event) => setCurrentValue(event.target.value)}
                  disabled={busy}
                />
              </label>
              <label className="form-label">
                Data do saldo
                <Input
                  type="date"
                  value={balanceDate}
                  max={localToday()}
                  onChange={(event) => setBalanceDate(event.target.value)}
                  required={!!currentValue.trim()}
                  disabled={busy}
                />
              </label>
            </>
          )}
          {error && (
            <p className="error-text" role="alert">
              {error}
            </p>
          )}
          <Button type="submit" disabled={busy || (!manual && !ticker)}>
            {busy ? "Salvando…" : "Salvar posição"}
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}

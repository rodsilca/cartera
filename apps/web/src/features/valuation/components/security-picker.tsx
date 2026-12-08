"use client";
import { useEffect, useState } from "react";
import { Popover } from "radix-ui";
import { Check, ChevronDown, Search } from "lucide-react";
import type { Security } from "@carteira/contracts/market-data";
import { apiRequest } from "@/lib/api-client";
export function SecurityPicker({
  security,
  disabled,
  onSelect,
}: {
  security: Security;
  disabled: boolean;
  onSelect: (ticker: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [local, setLocal] = useState<Security[]>([]);
  const [results, setResults] = useState<Security[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [active, setActive] = useState(0);
  const [retry, setRetry] = useState(0);
  useEffect(() => {
    if (!open) return;
    const controller = new AbortController();
    setLoading(true);
    setError("");
    setResults([]);
    setActive(0);
    const timer = setTimeout(
      async () => {
        try {
          const items = await apiRequest<Security[]>(
            `/api/securities?q=${encodeURIComponent(query)}`,
            { signal: controller.signal },
          );
          if (controller.signal.aborted) return;
          if (!query) setLocal(items);
          setResults(items);
        } catch (cause) {
          if (!controller.signal.aborted) {
            setError(
              cause instanceof Error ? cause.message : "Não foi possível buscar. Tente novamente.",
            );
            setResults(local.filter((item) => item.ticker.includes(query)));
          }
        } finally {
          if (!controller.signal.aborted) setLoading(false);
        }
      },
      query ? 300 : 0,
    );
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [open, query, retry]);
  function select(ticker: string) {
    setOpen(false);
    onSelect(ticker);
  }
  return (
    <Popover.Root
      open={open}
      onOpenChange={(value) => {
        setOpen(value);
        if (value) setQuery("");
      }}
    >
      <Popover.Trigger asChild>
        <button
          id="security-picker"
          className="ticker-trigger"
          disabled={disabled}
          aria-label={`Trocar ticker, ${security.ticker}`}
        >
          {security.ticker}
          <ChevronDown size={15} />
        </button>
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Content
          className="ticker-popover"
          align="start"
          sideOffset={12}
          collisionPadding={16}
        >
          <div className="ticker-search">
            <Search size={16} />
            <input
              autoFocus
              aria-label="Buscar ticker"
              role="combobox"
              aria-expanded="true"
              aria-controls="ticker-results"
              aria-activedescendant={
                results[active] ? `ticker-${results[active].ticker}` : undefined
              }
              autoComplete="off"
              spellCheck={false}
              placeholder="Buscar ticker"
              value={query}
              onChange={(event) =>
                setQuery(
                  event.target.value
                    .toUpperCase()
                    .replace(/[^A-Z0-9]/g, "")
                    .slice(0, 6),
                )
              }
              onKeyDown={(event) => {
                if (event.key === "ArrowDown" || event.key === "ArrowUp") {
                  event.preventDefault();
                  setActive((index) =>
                    Math.max(
                      0,
                      Math.min(results.length - 1, index + (event.key === "ArrowDown" ? 1 : -1)),
                    ),
                  );
                }
                if (event.key === "Enter" && results[active]) {
                  event.preventDefault();
                  select(results[active].ticker);
                }
              }}
            />
          </div>
          <div className="ticker-list-heading">{query ? "Resultados" : "Suas ações"}</div>
          <div className="ticker-results" id="ticker-results" role="listbox" aria-label="Tickers">
            {results.map((item, index) => (
              <button
                type="button"
                role="option"
                aria-selected={item.ticker === security.ticker}
                id={`ticker-${item.ticker}`}
                key={item.ticker}
                className={`ticker-option ${index === active ? "active" : ""}`}
                onMouseEnter={() => setActive(index)}
                onClick={() => select(item.ticker)}
              >
                <span>{item.ticker}</span>
                {item.ticker === security.ticker && <Check size={15} />}
              </button>
            ))}
          </div>
          <div className="ticker-search-status" role="status">
            {loading ? (
              "Buscando tickers…"
            ) : error ? (
              <>
                {error}
                <button type="button" onClick={() => setRetry((value) => value + 1)}>
                  Tentar novamente
                </button>
              </>
            ) : !results.length ? (
              query ? (
                "Nenhum ticker encontrado."
              ) : (
                "Busque um ticker para começar."
              )
            ) : query ? (
              "Selecione uma ação para analisar."
            ) : (
              "Busque outras ações pelo ticker."
            )}
          </div>
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}

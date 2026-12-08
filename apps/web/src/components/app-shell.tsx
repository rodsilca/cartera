"use client";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import {
  ChartNoAxesCombined,
  BriefcaseBusiness,
  PanelsTopLeft,
  RefreshCw,
  ArrowLeftRight,
} from "lucide-react";
import { apiRequest } from "@/lib/api-client";
import { cn } from "@/lib/utils";
const navigation = [
  { href: "/", label: "Carteira", icon: BriefcaseBusiness },
  { href: "/lancamentos", label: "Lançamentos", icon: ArrowLeftRight },
  { href: "/valuation", label: "Valuation", icon: ChartNoAxesCombined },
];
export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const [index, setIndex] = useState<{ points: number; change: number; time: string } | null>(null);
  const [indexState, setIndexState] = useState("Carregando…");
  const loadIndex = useCallback(async () => {
    try {
      setIndex(await apiRequest("/api/ibovespa"));
      setIndexState("");
    } catch {
      setIndex(null);
      setIndexState("Indisponível");
    }
  }, []);
  useEffect(() => {
    void loadIndex();
    const interval = setInterval(
      () => {
        if (document.visibilityState === "visible") void loadIndex();
      },
      30 * 60 * 1000,
    );
    return () => clearInterval(interval);
  }, [loadIndex]);
  return (
    <>
      <header className="app-header">
        <div className="header-brand-row">
          <div className="brand">
            <span className="brand-symbol" aria-hidden="true">
              <PanelsTopLeft size={22} strokeWidth={1.6} />
            </span>
            <Link href="/" className="brand-name">
              carteira<span>Caderno de valor</span>
            </Link>
          </div>
        </div>
        <div className="header-navigation">
          <nav aria-label="Navegação principal">
            {navigation.map(({ href, label, icon: Icon }) => (
              <Link
                key={href}
                href={href}
                aria-current={pathname === href ? "page" : undefined}
                className={cn("nav-link", pathname === href && "active")}
              >
                <Icon size={16} />
                {label}
              </Link>
            ))}
          </nav>
          <div className="header-market">
            <div className="index-quote" title="Fonte: brapi; cotação sujeita a atraso">
              <div>
                <strong>Ibovespa</strong>
                {index ? (
                  <>
                    {" "}
                    <span>
                      {index.points.toLocaleString("pt-BR", {
                        minimumFractionDigits: 2,
                        maximumFractionDigits: 2,
                      })}{" "}
                      pts
                    </span>{" "}
                    <span className={index.change < 0 ? "negative" : "positive"}>
                      {index.change >= 0 ? "+" : ""}
                      {index.change.toLocaleString("pt-BR", {
                        minimumFractionDigits: 2,
                        maximumFractionDigits: 2,
                      })}
                      %
                    </span>
                  </>
                ) : (
                  <span> {indexState}</span>
                )}
              </div>
              {index && (
                <small>
                  {new Intl.DateTimeFormat("pt-BR", {
                    timeZone: "America/Manaus",
                    day: "2-digit",
                    month: "2-digit",
                    year: "numeric",
                    hour: "2-digit",
                    minute: "2-digit",
                  }).format(new Date(index.time))}{" "}
                  · Manaus
                </small>
              )}
            </div>
            {pathname === "/" && (
              <button
                className="header-refresh"
                type="button"
                onClick={() => {
                  void loadIndex();
                  window.dispatchEvent(new Event("portfolio-refresh"));
                }}
              >
                <RefreshCw size={16} /> Atualizar cotações
              </button>
            )}
          </div>
        </div>
      </header>
      <main>{children}</main>
      <footer className="app-footer">
        <span>Carteira pessoal / Lucros descontados</span>
        <span>Valores em reais · Horários em Manaus (UTC−4)</span>
      </footer>
    </>
  );
}

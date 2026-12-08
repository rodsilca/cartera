import type { Metadata } from "next";
import "@fontsource-variable/inter";
import { AppShell } from "@/components/app-shell";
import "./globals.css";

export const metadata: Metadata = {
  title: "Carteira | Valuation pessoal",
  description:
    "Análises de ações brasileiras por lucros descontados, com dados rastreáveis e carteira local.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="pt-BR" className="dark">
      <body>
        <AppShell>{children}</AppShell>
      </body>
    </html>
  );
}

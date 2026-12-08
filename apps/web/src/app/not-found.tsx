import Link from "next/link";
import { Button } from "@/components/ui/button";

export default function NotFound() {
  return (
    <div className="empty-state">
      <h1>Página não encontrada</h1>
      <p>Volte ao valuation para abrir uma ação ou uma análise salva.</p>
      <Button asChild>
        <Link href="/valuation">Abrir valuation</Link>
      </Button>
    </div>
  );
}

import { Suspense } from "react";
import { AnalysesView } from "@/features/analyses/components/analyses-view";
import { ValuationDashboard } from "@/features/valuation/components/dashboard";

export default async function ValuationPage({
  searchParams,
}: {
  searchParams: Promise<{ ticker?: string; analysis?: string }>;
}) {
  const params = await searchParams;
  if (!params.ticker && !params.analysis) return <AnalysesView />;
  return (
    <Suspense fallback={<div className="page-wrap">Abrindo análise…</div>}>
      <ValuationDashboard />
    </Suspense>
  );
}

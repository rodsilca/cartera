import { redirect } from "next/navigation";
import { PortfolioView } from "@/features/portfolio/components/portfolio-view";

export default async function Home({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const parameters = await searchParams;
  const query = new URLSearchParams();
  for (const key of ["ticker", "analysis"]) {
    const value = parameters[key];
    if (typeof value === "string") query.set(key, value);
  }
  if (query.size) redirect(`/valuation?${query}`);
  return <PortfolioView />;
}

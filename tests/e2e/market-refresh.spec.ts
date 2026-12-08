import { test, expect } from "@playwright/test";
import { referenceSnapshot } from "../fixtures/reference-snapshot";

test("atualização em segundo plano preserva ações líquidas e premissas editadas", async ({
  page,
}) => {
  const initial = referenceSnapshot().market;
  initial.refreshStatus = "running";
  let completed = false;
  let calls = 0;
  await page.route("**/api/market/BBDC3*", (route) => {
    calls++;
    const market = structuredClone(initial);
    if (completed) {
      market.refreshStatus = "complete";
      market.indicators = [
        {
          year: 2025,
          roe: { ...market.profits[0].profit, value: "0.3", unit: "ratio", period: "2025" },
          payout: null,
        },
      ];
    }
    return route.fulfill({ json: market });
  });
  await page.goto("/valuation?ticker=BBDC3");
  await expect(
    page.getByText("Atualizando fontes em segundo plano. Você pode continuar editando."),
  ).toBeVisible();
  const shares = page.getByLabel("Ações excluindo tesouraria", { exact: true });
  await expect(shares).toHaveValue("10.577.012.028");
  await shares.fill("1000");
  await shares.blur();
  await page.getByLabel("ROI", { exact: true }).fill("15");
  await page.getByLabel("ROI", { exact: true }).blur();
  completed = true;
  await expect(
    page.getByText("Atualizando fontes em segundo plano. Você pode continuar editando."),
  ).toHaveCount(0);
  expect(calls).toBeGreaterThan(1);
  await expect(shares).toHaveValue("1.000");
  await expect(page.getByLabel("ROI", { exact: true })).toHaveValue("15");
  await page.screenshot({ path: "test-results/market-refresh-net-shares.png", fullPage: true });
});

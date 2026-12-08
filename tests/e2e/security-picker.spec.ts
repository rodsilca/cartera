import { expect, test } from "@playwright/test";
import { referenceSnapshot } from "../fixtures/reference-snapshot";

test("busca por ticker, protege edições e abre ação com dados pendentes", async ({ page }) => {
  const market = referenceSnapshot().market;
  const remote = {
    ticker: "MGLU3",
    companyName: "Magazine Luiza",
    shareClass: "ON",
    cvmCode: null,
    cnpj: null,
  };
  await page.route("**/api/market/BBDC3*", (route) => route.fulfill({ json: market }));
  await page.route("**/api/market/MGLU3*", (route) =>
    route.fulfill({
      json: {
        ...market,
        security: remote,
        profits: [],
        quote: null,
        capital: { issued: null, treasury: null },
        indicators: [],
        issues: ["Fundamentos pendentes"],
      },
    }),
  );
  await page.route("**/api/securities?*", (route) =>
    route.fulfill({
      json: new URL(route.request().url()).searchParams.get("q") ? [remote] : [market.security],
    }),
  );
  await page.goto("/valuation");
  const picker = page.getByRole("button", { name: "Trocar ticker, BBDC3" });
  await expect(picker).toBeEnabled();
  await picker.click();
  await expect(page.getByRole("option", { name: "BBDC3" })).toBeVisible();
  await page.screenshot({ path: "test-results/ticker-dropdown.png" });
  await page.getByRole("combobox").fill("mglu");
  await expect(page.getByRole("option", { name: "MGLU3" })).toBeVisible();
  await page.keyboard.press("Escape");
  const discount = page.getByLabel("Taxa de desconto", { exact: true });
  await discount.fill("15");
  await discount.press("Tab");
  await picker.click();
  await page.getByRole("combobox").fill("MGLU");
  await expect(page.getByRole("option", { name: "MGLU3" })).toBeVisible();
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("Enter");
  await expect(page.getByRole("dialog")).toBeVisible();
  await page.getByRole("button", { name: "Continuar editando" }).click();
  await expect(picker).toBeVisible();
  await picker.click();
  await page.getByRole("combobox").fill("MGLU");
  await page.getByRole("option", { name: "MGLU3" }).click();
  await page.getByRole("button", { name: "Descartar e trocar" }).click();
  await expect(page.getByRole("button", { name: "Trocar ticker, MGLU3" })).toBeEnabled();
  await expect(page.getByRole("button", { name: "Salvar análise" })).toBeDisabled();
  await expect(page.locator(".sources-panel")).toHaveCount(0);
  for (let year = market.coverage.firstYear; year < new Date().getFullYear(); year++) {
    await expect(page.getByLabel(`Lucro líquido ${year}`)).toHaveValue("");
    await expect(page.getByLabel(`Lucro líquido ${year}`)).toBeEditable();
  }
  const previousProfit = page.getByLabel(`Lucro líquido ${new Date().getFullYear() - 2}`);
  await previousProfit.fill("800");
  await previousProfit.blur();
  await expect(previousProfit).toHaveValue("800");
  const baseProfit = page.getByLabel(`Lucro líquido ${new Date().getFullYear() - 1}`);
  await expect(baseProfit).toHaveValue("");
  await expect(page.getByLabel("Ações excluindo tesouraria", { exact: true })).toHaveValue("");
  await expect(page.getByLabel("Payout", { exact: true })).toHaveValue("");
  await baseProfit.fill("1000");
  await baseProfit.blur();
  await page.getByLabel("Ações excluindo tesouraria", { exact: true }).fill("100");
  await page.getByLabel("Ações excluindo tesouraria", { exact: true }).blur();
  await page.getByLabel("Taxa de desconto", { exact: true }).fill("20");
  for (const offset of [1, 2, 3]) {
    const growth = page.getByLabel(
      `Crescimento projetado ${new Date().getFullYear() - 1 + offset}`,
    );
    await growth.fill("10");
    await growth.blur();
  }
  await expect(page.getByRole("button", { name: "Salvar análise" })).toBeEnabled();
  await expect(page.getByTestId("estimated-price")).not.toHaveText("—");
  await page.screenshot({ path: "test-results/valuation-inline-missing.png", fullPage: true });
  await baseProfit.fill("");
  await baseProfit.blur();
  await expect(baseProfit).toHaveValue("");
  await expect(page.getByRole("button", { name: "Salvar análise" })).toBeDisabled();
  await expect(previousProfit).toHaveValue("800");
});

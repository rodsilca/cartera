import { test, expect, type Page } from "@playwright/test";
import { referenceSnapshot } from "../fixtures/reference-snapshot";
import { findSecurity } from "@carteira/contracts/catalog";

test("home abre a carteira e o botão valuation seleciona a ação da posição", async ({ page }) => {
  await page.route("**/api/portfolio", (route) =>
    route.fulfill({
      json: {
        rows: [
          {
            ticker: "ITUB3",
            quantity: "8",
            averagePrice: "37.28",
            quote: null,
            invested: "298.24",
            current: null,
            difference: null,
            differencePercent: null,
            stale: false,
          },
        ],
        invested: "298.24",
        current: null,
        knownCurrent: "0",
        difference: null,
        differencePercent: null,
        missing: 1,
        stale: 0,
        issues: [],
      },
    }),
  );
  const market = referenceSnapshot().market;
  market.security = findSecurity("ITUB3");
  await page.route("**/api/market/ITUB3*", (route) => route.fulfill({ json: market }));
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "Sua carteira", exact: true })).toBeVisible();
  const navigation = page.getByRole("navigation", { name: "Navegação principal" });
  await expect(navigation.getByRole("link")).toHaveText(["Carteira", "Lançamentos", "Valuation"]);
  await expect(navigation.getByRole("link", { name: "Carteira", exact: true })).toHaveAttribute(
    "aria-current",
    "page",
  );
  await expect(page.getByText("Ambiente local", { exact: true })).toHaveCount(0);
  const valuation = page.getByRole("link", { name: "Fazer valuation de ITUB3" });
  for (const width of [1440, 1024, 390]) {
    await page.setViewportSize({ width, height: 900 });
    await expect(valuation).toBeVisible();
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth),
    ).toBe(true);
  }
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.screenshot({ path: "test-results/home-portfolio.png", fullPage: true });
  await valuation.click();
  await expect(page).toHaveURL(/\/valuation\?ticker=ITUB3$/);
  await expect(
    page.getByRole("region", { name: "Ação selecionada" }).getByText("ITUB3", { exact: true }),
  ).toHaveText("ITUB3");
  await expect(navigation.getByRole("link", { name: "Valuation", exact: true })).toHaveAttribute(
    "aria-current",
    "page",
  );
  await page.goto("/carteira");
  await expect(page).toHaveURL("http://127.0.0.1:3100/");
  await page.goto("/?ticker=ITUB3");
  await expect(page).toHaveURL(/\/valuation\?ticker=ITUB3$/);
  await expect(
    page.getByRole("region", { name: "Ação selecionada" }).getByText("ITUB3", { exact: true }),
  ).toHaveText("ITUB3");
});

async function enterIndicator(page: Page, name: string, value: string) {
  const field = page.getByLabel(name, { exact: true });
  await field.fill(value);
  await field.blur();
}

test("colunas permanecem na mesma posição quando os valores calculados aparecem", async ({
  page,
}) => {
  for (const width of [1440, 1024]) {
    await page.setViewportSize({ width, height: 900 });
    await page.goto("/valuation");
    await expect(page.getByRole("button", { name: "Atualizar dados", exact: true })).toBeEnabled();
    await page.getByLabel("Payout", { exact: true }).fill("65");
    await page.getByLabel("Payout", { exact: true }).blur();
    await page.getByLabel("ROI", { exact: true }).fill("13,93");
    await page.getByLabel("ROI", { exact: true }).blur();
    const cells = [
      page.getByLabel("Lucro líquido 2025"),
      page.getByLabel("Lucro projetado 2026"),
      page.getByLabel("Crescimento projetado 2026"),
      page.getByRole("columnheader", { name: "Valor presente" }),
    ];
    const before = await Promise.all(cells.map((cell) => cell.boundingBox()));
    await page.getByLabel("Taxa de desconto").fill("20");
    await expect(page.getByTestId("company-value")).toContainText("180.799.982.592");
    const after = await Promise.all(cells.map((cell) => cell.boundingBox()));
    for (let index = 0; index < cells.length; index++) {
      expect(before[index]).not.toBeNull();
      expect(after[index]).not.toBeNull();
      expect(Math.abs(before[index]!.x - after[index]!.x)).toBeLessThan(1);
      expect(Math.abs(before[index]!.y - after[index]!.y)).toBeLessThan(1);
      expect(Math.abs(before[index]!.width - after[index]!.width)).toBeLessThan(1);
    }
  }
});

test("payout e ROI preenchem o crescimento e perpetuidade inicia em 3%", async ({ page }) => {
  await page.goto("/valuation");
  await expect(page.getByRole("button", { name: "Atualizar dados", exact: true })).toBeEnabled();
  const current = page.getByRole("region", { name: "Realidade atual", exact: true });
  await expect(current.getByLabel("Ticker")).toHaveCount(0);
  await expect(page.getByLabel("Crescimento perpétuo")).toHaveValue("3");
  await page.getByLabel("Payout", { exact: true }).fill("65");
  await page.getByLabel("Payout", { exact: true }).blur();
  await page.getByLabel("ROI", { exact: true }).fill("13,93");
  await page.getByLabel("ROI", { exact: true }).blur();
  for (const year of [2026, 2027, 2028])
    await expect(page.getByLabel(`Crescimento projetado ${year}`)).toHaveValue("4,88");
  await page.getByLabel("Taxa de desconto").fill("20");
  await expect(page.getByTestId("estimated-price")).toHaveText("R$ 17,09");
  await page.getByLabel("Crescimento projetado 2027").fill("9");
  await page.getByLabel("Crescimento projetado 2027").blur();
  await page.getByLabel("ROI", { exact: true }).fill("20");
  await page.getByLabel("ROI", { exact: true }).blur();
  await expect(page.getByLabel("Crescimento projetado 2026")).toHaveValue("7");
  await expect(page.getByLabel("Crescimento projetado 2027")).toHaveValue("9");
  await expect(page.getByLabel("Crescimento projetado 2028")).toHaveValue("7");
});

test("cenário numérico, dois snapshots, reabertura e dados atuais separados", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.goto("/valuation");
  await expect(page.getByRole("button", { name: "Atualizar dados", exact: true })).toBeEnabled();
  await expect(page.getByTestId("estimated-price")).toHaveText("—");
  await enterIndicator(page, "Payout", "65");
  await enterIndicator(page, "ROI", "13,93");
  await page.getByRole("textbox", { name: "Taxa de desconto", exact: true }).fill("20");
  await page.getByRole("textbox", { name: "Crescimento perpétuo", exact: true }).fill("3");
  await page.getByRole("textbox", { name: "Crescimento perpétuo", exact: true }).blur();
  await expect(page.getByTestId("estimated-price")).toHaveText("R$ 17,09");
  await expect(page.getByText("5,05%", { exact: true })).toBeVisible();
  await expect(page.locator(".projection-row")).toHaveCount(3);
  await page.getByRole("button", { name: "Salvar análise", exact: true }).click();
  await page.getByLabel("Nome do cenário").fill("Fixture E2E · cenário A");
  await page.getByRole("button", { name: "Salvar retrato", exact: true }).click();
  await expect(page).toHaveURL(/analysis=/);
  const firstUrl = page.url();
  await expect(page.getByLabel("Taxa de desconto")).toBeDisabled();
  await page.reload();
  await page.getByRole("button", { name: "Criar novo cenário", exact: true }).click();
  await expect(page.getByLabel("Taxa de desconto")).toHaveValue("20");
  await page.getByLabel("Taxa de desconto").fill("18");
  await page.getByRole("button", { name: "Salvar análise", exact: true }).click();
  await page.getByLabel("Nome do cenário").fill("Fixture E2E · cenário B");
  await page.getByRole("button", { name: "Salvar retrato", exact: true }).click();
  await expect(page).toHaveURL(/analysis=/);
  expect(page.url()).not.toBe(firstUrl);
  await page.goto("/analises");
  await expect(page.getByText("Fixture E2E · cenário A", { exact: true })).toBeVisible();
  await expect(page.getByText("Fixture E2E · cenário B", { exact: true })).toBeVisible();
  await page.goto("/valuation");
  await page.route("**/api/market/BBDC3*", async (route) => {
    const market = referenceSnapshot().market;
    market.quote = { ...market.quote!, value: "20" };
    await route.fulfill({ json: market });
  });
  await page.getByRole("button", { name: "Atualizar dados", exact: true }).click();
  await expect(page.getByRole("button", { name: "Atualizar dados", exact: true })).toBeEnabled({
    timeout: 120000,
  });
  await page.goto(firstUrl);
  await expect(page.getByLabel("Taxa de desconto")).toHaveValue("20");
  await page.screenshot({ path: "test-results/valuation-desktop.png", fullPage: true });
  await page.setViewportSize({ width: 1280, height: 800 });
  await expect(page.locator("body")).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(
    true,
  );
  await page.screenshot({ path: "test-results/valuation-notebook.png", fullPage: true });
  await page.setViewportSize({ width: 390, height: 844 });
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(
    true,
  );
  await page.screenshot({ path: "test-results/valuation-mobile.png", fullPage: true });
  expect(errors).toEqual([]);
});

test("edições na projeção recalculam e sobrevivem ao salvamento", async ({ page }) => {
  await page.goto("/valuation");
  await expect(page.getByRole("button", { name: "Atualizar dados", exact: true })).toBeEnabled();
  await page.getByLabel("Taxa de desconto").fill("20");
  await page.getByLabel("Crescimento perpétuo").fill("3");
  await page.getByLabel("Crescimento perpétuo").blur();
  await page.getByLabel("Lucro projetado 2026").fill("1.000");
  await page.getByLabel("Lucro projetado 2026").blur();
  await page.getByLabel("Crescimento projetado 2026").fill("50");
  await page.getByLabel("Crescimento projetado 2026").blur();
  await expect(page.getByLabel("Lucro projetado 2026")).toHaveValue("1.000");
  await page.getByLabel("Crescimento projetado 2027").fill("10");
  await page.getByLabel("Crescimento projetado 2027").blur();
  await page.getByLabel("Lucro projetado 2028").fill("2000");
  await page.getByLabel("Lucro projetado 2028").blur();
  await expect(page.getByLabel("Lucro projetado 2027")).toHaveValue("1.100");
  await page.getByRole("button", { name: "Salvar análise", exact: true }).click();
  await page.getByLabel("Nome do cenário").fill("Fixture E2E · projeções editadas");
  await page.getByRole("button", { name: "Salvar retrato", exact: true }).click();
  await expect(page).toHaveURL(/analysis=/);
  await page.reload();
  await expect(page.getByLabel("Lucro projetado 2026")).toHaveValue("1.000");
  await expect(page.getByLabel("Crescimento projetado 2026")).toHaveValue("50");
  await expect(page.getByLabel("Crescimento projetado 2027")).toHaveValue("10");
  await expect(page.getByLabel("Lucro projetado 2028")).toHaveValue("2.000");
});

test("compras repetidas, totais e venda total de uma posição", async ({ page, request }) => {
  await page.route("**/api/portfolio/assets?*", (route) =>
    route.fulfill({
      json: [
        { ticker: "BBDC3", assetType: "stock", name: "Fixture E2E · Bradesco", maturityDate: null },
      ],
    }),
  );
  await page.goto("/");
  for (const quantity of ["100", "100"]) {
    await page.getByRole("button", { name: "Adicionar posição", exact: true }).click();
    const dialog = page.getByRole("dialog");
    await dialog.getByRole("combobox", { name: "Ativo", exact: true }).fill("BBDC3");
    await dialog.getByRole("listbox").getByRole("option").first().click();
    await dialog.getByLabel("Quantidade", { exact: true }).fill(quantity);
    await dialog.getByLabel("Preço unitário (R$)", { exact: true }).fill("12,50");
    await dialog.getByRole("button", { name: "Adicionar lançamento", exact: true }).click();
    await expect(dialog).toBeHidden();
  }
  await expect(page.getByText("R$ 2.500,00", { exact: true }).first()).toBeVisible();
  const toast = page.getByRole("status").filter({ hasText: "Lançamento salvo." });
  await expect(toast).toHaveCSS("position", "fixed");
  await expect(toast).toHaveCount(0, { timeout: 6500 });
  await page.reload();
  await page.getByRole("button", { name: "Registrar venda de BBDC3" }).click();
  await page.getByRole("dialog").getByLabel("Preço unitário (R$)").fill("15");
  await page
    .getByRole("dialog")
    .getByRole("button", { name: "Adicionar lançamento", exact: true })
    .click();
  await expect(page.getByRole("dialog")).toBeHidden();
  await expect(
    page.getByText("Sua carteira começa com uma posição.", { exact: false }),
  ).toBeVisible();
  const history = await (await request.get("/api/portfolio/history")).json();
  for (const entry of history.entries.toReversed())
    await request.delete(`/api/portfolio/entries?id=${entry.id}`, {
      headers: { Origin: "http://127.0.0.1:3100" },
    });
});

test("os quatro campos da planilha aceitam entradas diretas e preservam o histórico oficial", async ({
  page,
}) => {
  await page.goto("/valuation");
  await expect(page.getByRole("button", { name: "Atualizar dados", exact: true })).toBeEnabled();
  await expect(page.getByLabel("Exercício-base")).toHaveCount(0);
  await expect(page.getByLabel("Margem de segurança")).toHaveCount(0);
  const current = page.getByRole("region", { name: "Realidade atual", exact: true });
  await current.getByLabel("Preço por ação atual").fill("10");
  await current.getByLabel("Preço por ação atual").blur();
  await current.getByLabel("Ações excluindo tesouraria").fill("1000");
  await current.getByLabel("Ações excluindo tesouraria").blur();
  await expect(current.getByText("R$ 10.000,00", { exact: true })).toBeVisible();
  await page.getByLabel("Lucro líquido 2025").fill("1000");
  await page.getByLabel("Lucro líquido 2025").blur();
  await page.getByLabel("Taxa de desconto").fill("20");
  await page.getByLabel("Crescimento perpétuo").fill("3");
  await page.getByLabel("Crescimento perpétuo").blur();
  for (const year of [2026, 2027, 2028]) {
    await page.getByLabel(`Crescimento projetado ${year}`).fill("10");
    await page.getByLabel(`Crescimento projetado ${year}`).blur();
  }
  await expect(page.getByLabel("Lucro projetado 2026")).toHaveValue("1.100");
  await page.getByRole("button", { name: "Salvar análise", exact: true }).click();
  await page.getByLabel("Nome do cenário").fill("Fixture E2E · células da planilha");
  const response = page.waitForResponse(
    (response) =>
      response.url().endsWith("/api/analyses") && response.request().method() === "POST",
  );
  await page.getByRole("button", { name: "Salvar retrato", exact: true }).click();
  const saved = await (await response).json();
  expect(saved.snapshot.historyAdjustments["2025"].value).toBe("1000");
  expect(saved.snapshot.historyAdjustments["2025"].original.value).toBe("23924636000");
  expect(saved.result.shares).toBe("1000");
});

test("validação do servidor rejeita origem externa e cenário inválido", async ({ request }) => {
  const external = await request.put("/api/portfolio", {
    headers: { Origin: "https://example.com" },
    data: { ticker: "BBDC3", quantity: "10", averagePrice: "10" },
  });
  expect(external.status()).toBe(400);
  const invalid = await request.post("/api/analyses", {
    headers: { Origin: "http://127.0.0.1:3100" },
    data: { name: "Cenário inválido", snapshot: {} },
  });
  expect(invalid.status()).toBe(400);
});

test("diálogo de ajuste funciona pelo teclado e restaura o foco", async ({ page }) => {
  await page.goto("/valuation");
  const button = page.getByRole("button", { name: "Ajustar cotação", exact: true });
  await expect(button).toBeEnabled();
  await button.focus();
  await page.keyboard.press("Enter");
  const dialog = page.getByRole("dialog");
  await expect(dialog.getByLabel("Valor (R$)", { exact: true })).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(dialog.getByLabel("Horário da cotação em Manaus")).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
  await expect(button).toBeFocused();
});

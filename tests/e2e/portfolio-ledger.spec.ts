import { mkdir } from "node:fs/promises";
import { test, expect } from "@playwright/test";

test("lançamentos separados, correções, filtros e gráficos com dados reais do banco de teste", async ({
  page,
  request,
}) => {
  const headers = { Origin: "http://127.0.0.1:3100" };
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  for (const input of [
    {
      ticker: "HGLG11",
      assetType: "fii",
      date: "2026-01-10",
      side: "buy",
      quantity: "4",
      price: "100",
      costs: "4",
    },
    {
      ticker: "HGLG11",
      assetType: "fii",
      date: "2026-02-10",
      side: "sell",
      quantity: "1",
      price: "150",
      costs: "2",
    },
    {
      ticker: "BOVA11",
      assetType: "etf",
      date: "2026-02-11",
      side: "buy",
      quantity: "2",
      price: "80",
      costs: "0",
    },
  ])
    expect((await request.post("/api/portfolio/entries", { headers, data: input })).ok()).toBe(
      true,
    );
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "Evolução do patrimônio" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Ativos na carteira" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Consolidação de aportes" })).toHaveCount(0);
  await page.getByLabel("Tipo na distribuição").selectOption("fii");
  await expect(
    page.locator(".distribution-content").getByText("HGLG11", { exact: true }),
  ).toBeVisible();
  await expect(
    page.locator(".distribution-content").getByText("100,00%", { exact: true }),
  ).toBeVisible();
  await page.getByLabel("Tipo na evolução").selectOption("etf");
  await page.getByLabel("Período da evolução").selectOption("all");
  await mkdir(".impeccable/review", { recursive: true });
  for (const [name, width, height] of [
    ["desktop", 1440, 1000],
    ["mobile", 390, 844],
  ] as const) {
    await page.setViewportSize({ width, height });
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
      true,
    );
    await page.screenshot({
      path: `.impeccable/review/ledger-portfolio-${name}.png`,
      fullPage: true,
    });
  }
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.getByRole("link", { name: "Lançamentos", exact: true }).click();
  await expect(page).toHaveURL(/lancamentos$/);
  await expect(page.getByRole("heading", { name: "Consolidação de aportes" })).toBeVisible();
  await page.getByLabel("Período da consolidação").selectOption("all");
  await page.getByLabel("Tipo na consolidação").selectOption("fii");
  await page.locator(".chart-data summary").click();
  await expect(page.locator(".chart-data")).toContainText("R$ 404,00");
  await expect(page.locator(".chart-data")).toContainText("R$ 148,00");
  await page.getByLabel("Período da consolidação").selectOption("3");
  await expect(page.locator(".chart-panel").first()).toContainText("Nenhum dado neste período.");
  await page.getByLabel("Período da consolidação").selectOption("all");
  await page.getByLabel("Agrupamento da consolidação").selectOption("year");
  await expect(page.locator(".chart-data tbody tr")).toHaveCount(1);
  await page.getByLabel("Buscar ativo nos lançamentos").fill("HGLG");
  await expect(page.locator(".history-panel tbody tr")).toHaveCount(2);
  await page.getByLabel("Tipo nos lançamentos").selectOption("etf");
  await expect(page.locator(".history-panel tbody tr")).toHaveCount(0);
  await page.getByLabel("Tipo nos lançamentos").selectOption("all");
  await page.getByLabel("Período dos lançamentos").selectOption("3");
  await expect(page.locator(".history-panel tbody tr")).toHaveCount(0);
  await page.getByLabel("Período dos lançamentos").selectOption("all");
  await page.getByLabel("Operação nos lançamentos").selectOption("sell");
  await expect(page.locator(".history-panel tbody tr")).toHaveCount(1);
  await page.getByRole("button", { name: "Editar lançamento HGLG11 2026-02-10" }).click();
  await page.getByRole("dialog").getByLabel("Quantidade", { exact: true }).fill("2");
  await page
    .getByRole("dialog")
    .getByRole("button", { name: "Salvar lançamento", exact: true })
    .click();
  await expect(page.getByRole("dialog")).toBeHidden();
  const updated = await (await request.get("/api/portfolio")).json();
  expect(
    Number(updated.rows.find((row: { ticker: string }) => row.ticker === "HGLG11").quantity),
  ).toBe(2);
  await page.getByLabel("Operação nos lançamentos").selectOption("buy");
  await page.getByRole("button", { name: "Excluir lançamento HGLG11 2026-01-10" }).click();
  await page
    .getByRole("dialog")
    .getByRole("button", { name: "Excluir lançamento", exact: true })
    .click();
  await expect(page.getByRole("dialog").getByRole("alert")).toContainText("negativa");
  await page.getByRole("dialog").getByRole("button", { name: "Cancelar", exact: true }).click();
  await page.getByLabel("Buscar ativo nos lançamentos").fill("");
  await page.getByLabel("Operação nos lançamentos").selectOption("all");
  for (const [name, width, height] of [
    ["desktop", 1440, 1000],
    ["mobile", 390, 844],
  ] as const) {
    await page.setViewportSize({ width, height });
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
      true,
    );
    await page.screenshot({
      path: `.impeccable/review/ledger-history-${name}.png`,
      fullPage: true,
    });
  }
  const scrollTable = page.locator(".history-panel .positions-table");
  await scrollTable.scrollIntoViewIfNeeded();
  await scrollTable.evaluate((element) => {
    element.scrollLeft = element.scrollWidth;
  });
  await expect(
    page.getByRole("button", { name: "Editar lançamento HGLG11 2026-02-10" }),
  ).toBeInViewport();
  expect(
    await scrollTable.evaluate(
      (element) => element.scrollLeft > 0 && getComputedStyle(element).overflowX === "auto",
    ),
  ).toBe(true);
  await page.screenshot({
    path: ".impeccable/review/ledger-history-mobile-actions.png",
    fullPage: true,
  });
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.getByRole("button", { name: "Adicionar lançamento", exact: true }).click();
  for (const [name, width, height] of [
    ["desktop", 1440, 1000],
    ["mobile", 390, 844],
  ] as const) {
    await page.setViewportSize({ width, height });
    await page.screenshot({ path: `.impeccable/review/ledger-dialog-${name}.png`, fullPage: true });
  }
  await page.keyboard.press("Escape");
  const history = await (await request.get("/api/portfolio/history")).json();
  for (const entry of history.entries.toReversed())
    expect((await request.delete(`/api/portfolio/entries?id=${entry.id}`, { headers })).ok()).toBe(
      true,
    );
  expect(errors).toEqual([]);
});

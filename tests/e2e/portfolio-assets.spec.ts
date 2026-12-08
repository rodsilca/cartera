import { mkdir } from "node:fs/promises";
import { test, expect } from "@playwright/test";

const assets = [
  { ticker: "HGLG11", assetType: "fii", name: "Fixture E2E · FII", maturityDate: null },
  { ticker: "BOVA11", assetType: "etf", name: "Fixture E2E · ETF", maturityDate: null },
  {
    ticker: "ipca-2035-05-15",
    assetType: "treasury",
    name: "Fixture E2E · Tesouro IPCA+ 2035",
    maturityDate: "2035-05-15",
  },
];

test("carteira separa tipos, salva frações e saldo manual, reabre e remove sem afetar outras seções", async ({
  page,
  request,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await request.put("/api/portfolio", {
    headers: { Origin: "http://127.0.0.1:3100" },
    data: { ticker: "BBDC3", quantity: "10", averagePrice: "10" },
  });
  await page.route("**/api/portfolio/assets?*", (route) => {
    const type = new URL(route.request().url()).searchParams.get("type");
    return route.fulfill({ json: assets.filter((asset) => asset.assetType === type) });
  });
  await page.goto("/");
  for (const asset of assets) {
    const label =
      asset.assetType === "fii" ? "FIIs" : asset.assetType === "etf" ? "ETFs" : "Tesouro Direto";
    await page.getByRole("button", { name: "Adicionar posição", exact: true }).click();
    await page.getByRole("dialog").getByLabel("Tipo de ativo").selectOption(asset.assetType);
    const dialog = page.getByRole("dialog");
    await dialog
      .getByRole("combobox", { name: "Ativo", exact: true })
      .fill(asset.assetType === "treasury" ? "2035" : asset.ticker);
    await expect(dialog.getByLabel("Ativo", { exact: true })).toBeEnabled();
    await dialog.getByRole("listbox").getByRole("option").first().click();
    await dialog
      .getByLabel("Quantidade", { exact: true })
      .fill(asset.assetType === "treasury" ? "0,25" : asset.assetType === "fii" ? "2" : "1");
    await dialog
      .getByLabel("Preço unitário (R$)", { exact: true })
      .fill(asset.assetType === "treasury" ? "2000" : "100");
    await dialog.getByRole("button", { name: "Adicionar lançamento", exact: true }).click();
    await expect(dialog).toBeHidden();
  }
  await page.getByRole("button", { name: "Adicionar posição", exact: true }).click();
  await page.getByRole("dialog").getByLabel("Tipo de ativo").selectOption("fixed_income");
  let dialog = page.getByRole("dialog");
  await dialog.getByLabel("Nome do investimento").fill("CDB · Fixture E2E manual");
  await dialog.getByLabel("Valor do aporte / resgate (R$)", { exact: true }).fill("1000");
  await dialog.getByLabel("Vencimento (opcional)").fill("2027-11-03");
  await dialog.getByRole("button", { name: "Adicionar lançamento", exact: true }).click();
  await expect(dialog).toBeHidden();
  await page
    .getByRole("button", { name: "Editar saldo inicial de CDB · Fixture E2E manual", exact: true })
    .click();
  dialog = page.getByRole("dialog");
  await dialog.getByLabel("Saldo atual (R$) (opcional)", { exact: true }).fill("1100");
  await dialog.getByLabel("Data do saldo", { exact: true }).fill("2025-11-03");
  await dialog.getByRole("button", { name: "Salvar posição", exact: true }).click();
  await expect(dialog).toBeHidden();
  await page.reload();
  for (const name of ["Ações", "FIIs", "ETFs", "Tesouro Direto", "Renda fixa privada"])
    await expect(page.getByRole("region", { name: new RegExp(`^${name}`) })).toBeVisible();
  const treasury = page.getByRole("region", { name: /^Tesouro Direto/ });
  await expect(treasury.getByRole("cell", { name: "0,25", exact: true })).toBeVisible();
  await expect(treasury.getByRole("cell", { name: "R$ 600,00", exact: true })).toBeVisible();
  await expect(page.getByRole("link", { name: "Fazer valuation de BBDC3" })).toBeVisible();
  await expect(treasury.getByRole("link", { name: /valuation/ })).toHaveCount(0);
  const manual = page.getByRole("region", { name: /^Renda fixa privada/ });
  await expect(manual.getByText("Manual · 03/11/2025")).toBeVisible();
  await page
    .getByRole("button", { name: "Editar saldo inicial de CDB · Fixture E2E manual", exact: true })
    .click();
  dialog = page.getByRole("dialog");
  await dialog.getByLabel("Saldo atual (R$) (opcional)", { exact: true }).fill("");
  await dialog.getByRole("button", { name: "Salvar posição", exact: true }).click();
  await expect(dialog).toBeHidden();
  await expect(manual.getByText("Saldo pendente", { exact: true })).toBeVisible();
  await expect(page.getByText(/posição sem preço ou saldo/)).toBeVisible();
  await page
    .getByRole("button", { name: "Editar saldo inicial de CDB · Fixture E2E manual", exact: true })
    .click();
  await page
    .getByRole("dialog")
    .getByLabel("Saldo atual (R$) (opcional)", { exact: true })
    .fill("1100");
  await page
    .getByRole("dialog")
    .getByRole("button", { name: "Salvar posição", exact: true })
    .click();
  await expect(page.getByRole("dialog")).toBeHidden();
  await mkdir(".impeccable/review", { recursive: true });
  for (const [name, width, height] of [
    ["desktop", 1440, 1000],
    ["mobile", 390, 844],
  ] as const) {
    await page.setViewportSize({ width, height });
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth),
    ).toBe(true);
    await page.screenshot({ path: `.impeccable/review/${name}.png`, fullPage: true });
  }
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.getByRole("button", { name: "Registrar venda de HGLG11", exact: true }).click();
  await page.getByRole("dialog").getByLabel("Preço unitário (R$)").fill("150");
  await page
    .getByRole("dialog")
    .getByRole("button", { name: "Adicionar lançamento", exact: true })
    .click();
  await expect(page.getByRole("dialog")).toBeHidden();
  await expect(page.getByRole("region", { name: /^FIIs/ })).toHaveCount(0);
  await expect(
    treasury.getByText("Fixture E2E · Tesouro IPCA+ 2035", { exact: true }),
  ).toBeVisible();
  const history = await (await request.get("/api/portfolio/history")).json();
  for (const entry of history.entries.toReversed())
    await request.delete(`/api/portfolio/entries?id=${entry.id}`, {
      headers: { Origin: "http://127.0.0.1:3100" },
    });
  const current = await (await request.get("/api/portfolio")).json();
  for (const position of current.rows)
    await request.delete(`/api/portfolio?ticker=${encodeURIComponent(position.ticker)}`, {
      headers: { Origin: "http://127.0.0.1:3100" },
    });
  expect(errors).toEqual([]);
});

test("rejeita frações de FII e troca de categoria e permite tentar uma busca com falha", async ({
  page,
  request,
}) => {
  const headers = { Origin: "http://127.0.0.1:3100" };
  const invalid = await request.put("/api/portfolio", {
    headers,
    data: { ticker: "HGLG11", assetType: "fii", quantity: "0.25", averagePrice: "100" },
  });
  expect(invalid.status()).toBe(400);
  const mismatch = await request.put("/api/portfolio", {
    headers,
    data: { ticker: "HGLG11", assetType: "etf", quantity: "1", averagePrice: "100" },
  });
  expect(mismatch.status()).toBe(400);
  let attempts = 0;
  await page.route("**/api/portfolio/assets?*", (route) => {
    attempts += 1;
    return route.fulfill(
      attempts === 1
        ? { status: 502, json: { error: "Fixture: provedor indisponível." } }
        : { json: [{ ...assets[0], ticker: "HGRU11" }] },
    );
  });
  await page.goto("/");
  await expect(page.getByRole("region", { name: /^FIIs/ })).toHaveCount(0);
  await page.getByRole("button", { name: "Adicionar posição", exact: true }).click();
  await page.getByRole("dialog").getByLabel("Tipo de ativo").selectOption("fii");
  const dialog = page.getByRole("dialog");
  await dialog.getByRole("combobox", { name: "Ativo", exact: true }).fill("HGRU11");
  await expect(dialog.getByText("Fixture: provedor indisponível.")).toBeVisible();
  await dialog.getByRole("button", { name: "Tentar busca novamente" }).click();
  await expect(dialog.getByLabel("Ativo", { exact: true })).toBeEnabled();
  await expect(dialog.getByRole("listbox").getByRole("option").first()).toBeVisible();
  await page.screenshot({ path: ".impeccable/review/asset-picker-desktop.png", fullPage: true });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.screenshot({ path: ".impeccable/review/asset-picker-mobile.png", fullPage: true });
  await page.setViewportSize({ width: 1440, height: 1000 });
  await dialog.getByRole("combobox", { name: "Ativo", exact: true }).focus();
  await dialog.getByRole("combobox", { name: "Ativo", exact: true }).press("Enter");
  await expect(dialog.getByRole("combobox", { name: "Ativo", exact: true })).toHaveValue("HGRU11");
  await dialog.getByLabel("Tipo de ativo").selectOption("etf");
  await expect(dialog.getByRole("button", { name: "Adicionar lançamento" })).toBeDisabled();
  await dialog.getByRole("combobox", { name: "Ativo", exact: true }).fill("");
  await expect(dialog.getByText("Consultando ativos…")).toHaveCount(0);
  await page.keyboard.press("Escape");
  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
});

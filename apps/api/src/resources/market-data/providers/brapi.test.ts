import { afterEach, expect, it, vi } from "vitest";
import { searchBrapiTickers, searchBrapiPortfolioAssets } from "./brapi.js";

afterEach(() => vi.unstubAllGlobals());

it("filtra nomes, ativos inativos e outros tipos sem cadastrar resultados", async () => {
  const fetchMock = vi.fn().mockResolvedValue(
    Response.json({
      results: [
        {
          symbol: "MGLU3",
          name: "Magazine Luiza",
          assetType: "stock",
          subType: "stock",
          isActive: true,
        },
        {
          symbol: "ABCD3",
          name: "MGLU empresa",
          assetType: "stock",
          subType: "stock",
          isActive: true,
        },
        { symbol: "MGLU4", name: "Antiga", assetType: "stock", subType: "stock", isActive: false },
        { symbol: "MGLU5", name: "Outro tipo", assetType: "fund", subType: "etf", isActive: true },
      ],
    }),
  );
  vi.stubGlobal("fetch", fetchMock);
  expect(await searchBrapiTickers("MGLU")).toEqual([
    { ticker: "MGLU3", companyName: "Magazine Luiza", shareClass: "ON", cvmCode: null, cnpj: null },
  ]);
  expect(fetchMock.mock.calls[0][0]).toContain("search=MGLU");
});

it("informa indisponibilidade em vez de apresentar uma lista vazia", async () => {
  vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(null, { status: 429 })));
  await expect(searchBrapiTickers("ABCD")).rejects.toThrow("HTTP 429");
});

it("distingue FII e ETF pelo tipo do provedor, sem inferir pelo final 11", async () => {
  vi.stubGlobal(
    "fetch",
    vi.fn().mockImplementation(async () =>
      Response.json({
        results: [
          {
            symbol: "ABCD11",
            name: "Fixture de FII",
            assetType: "fund",
            subType: "fii",
            isActive: true,
          },
          {
            symbol: "EFGH11",
            name: "Fixture de ETF",
            assetType: "fund",
            subType: "etf",
            isActive: true,
          },
          {
            symbol: "IJKL11",
            name: "Fixture de outro fundo",
            assetType: "fund",
            subType: "fi-agro",
            isActive: true,
          },
        ],
      }),
    ),
  );
  expect((await searchBrapiPortfolioAssets("11", "fii")).map((asset) => asset.ticker)).toEqual([
    "ABCD11",
  ]);
  expect((await searchBrapiPortfolioAssets("11", "etf")).map((asset) => asset.ticker)).toEqual([
    "EFGH11",
  ]);
});

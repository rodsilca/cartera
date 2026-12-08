import {
  readPortfolio,
  upsertPosition,
  removePosition,
  readHistory,
  writeEntry,
  deleteEntry,
} from "./portfolio.service.js";
import { positionSchema, portfolioAssetCodeSchema, assetTypeSchema } from "./portfolio.schemas.js";
import { searchPortfolioAssets } from "./portfolio-assets.service.js";
import { z } from "zod";
import { errorResponse, requireLocalMutation, readJson } from "../../middlewares/http.js";

export async function GET() {
  try {
    return Response.json(await readPortfolio(true));
  } catch (error) {
    return errorResponse(error);
  }
}

export async function PUT(request: Request) {
  try {
    requireLocalMutation(request);
    await upsertPosition(positionSchema.parse(await readJson(request)));
    return Response.json(await readPortfolio(true));
  } catch (error) {
    return errorResponse(error);
  }
}

export async function DELETE(request: Request) {
  try {
    requireLocalMutation(request);
    const ticker = portfolioAssetCodeSchema.parse(new URL(request.url).searchParams.get("ticker"));
    await removePosition(ticker);
    return Response.json(await readPortfolio());
  } catch (error) {
    return errorResponse(error);
  }
}

export async function SEARCH(request: Request) {
  try {
    const parameters = new URL(request.url).searchParams;
    const assetType = assetTypeSchema.parse(parameters.get("type"));
    const query = z
      .string()
      .trim()
      .max(100)
      .parse(parameters.get("q") ?? "");
    return Response.json(await searchPortfolioAssets(assetType, query));
  } catch (error) {
    if (!(error instanceof z.ZodError))
      return Response.json(
        { error: error instanceof Error ? error.message : "Busca indisponível. Tente novamente." },
        { status: 502 },
      );
    return errorResponse(error);
  }
}

export async function HISTORY() {
  try {
    return Response.json(await readHistory());
  } catch (error) {
    return errorResponse(error);
  }
}
export async function ENTRY(request: Request) {
  try {
    requireLocalMutation(request);
    if (request.method === "DELETE")
      await deleteEntry(new URL(request.url).searchParams.get("id") ?? "");
    else await writeEntry(await readJson(request));
    return Response.json(await readPortfolio());
  } catch (error) {
    return errorResponse(error);
  }
}

import { loadMarketData } from "./market-data.service.js";
import { errorResponse, requireLocalMutation } from "../../middlewares/http.js";
import { tickerSchema } from "../schemas.js";

export async function IBOVESPA() {
  try {
    const { fetchIbovespa } = await import("./providers/brapi.js");
    return Response.json(await fetchIbovespa(), { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    return errorResponse(error);
  }
}

export async function GET(request: Request, context: { params: Promise<Record<string, string>> }) {
  try {
    const ticker = tickerSchema.parse((await context.params).ticker);
    return Response.json(
      await loadMarketData(ticker, {
        background: new URL(request.url).searchParams.get("background") === "1",
      }),
      {
        headers: { "Cache-Control": "no-store" },
      },
    );
  } catch (error) {
    return errorResponse(error);
  }
}

export async function POST(request: Request, context: { params: Promise<Record<string, string>> }) {
  try {
    requireLocalMutation(request);
    const ticker = tickerSchema.parse((await context.params).ticker);
    return Response.json(
      await loadMarketData(ticker, {
        force: true,
        background: new URL(request.url).searchParams.get("background") === "1",
      }),
    );
  } catch (error) {
    return errorResponse(error);
  }
}

export async function SEARCH(request: Request) {
  try {
    const query = (new URL(request.url).searchParams.get("q") ?? "").trim().toUpperCase();
    if (!/^[A-Z0-9]{0,6}$/.test(query)) throw new Error("Busque somente pelo ticker.");
    const { listLocalSecurities } = await import("./market-data.repository.js");
    const local = await listLocalSecurities();
    if (!query) return Response.json(local);
    const { searchBrapiTickers } = await import("./providers/brapi.js");
    const remote = await searchBrapiTickers(query);
    return Response.json(
      [
        ...new Map(
          [...remote, ...local.filter((item) => item.ticker.includes(query))].map((item) => [
            item.ticker,
            item,
          ]),
        ).values(),
      ].sort((a, b) => a.ticker.localeCompare(b.ticker)),
    );
  } catch (error) {
    return errorResponse(error);
  }
}

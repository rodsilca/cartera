import { listAnalyses, saveAnalysis } from "./analyses.service.js";
import { createAnalysisSchema } from "./analyses.schemas.js";
import { errorResponse, requireLocalMutation, readJson } from "../../middlewares/http.js";
import { calculateSnapshot, canSaveSnapshot } from "@carteira/valuation/snapshot-model";

export async function GET() {
  try {
    return Response.json(await listAnalyses());
  } catch (error) {
    return errorResponse(error);
  }
}

export async function POST(request: Request) {
  try {
    requireLocalMutation(request);
    const { name, snapshot } = createAnalysisSchema.parse(await readJson(request));
    const result = calculateSnapshot(snapshot);
    if (!canSaveSnapshot(snapshot))
      return Response.json(
        {
          error: [...result.errors, "Complete as entradas do cenário para salvar."].join(" "),
        },
        { status: 400 },
      );
    return Response.json(await saveAnalysis(name, snapshot), { status: 201 });
  } catch (error) {
    return errorResponse(error);
  }
}

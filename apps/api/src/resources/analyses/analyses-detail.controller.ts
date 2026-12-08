import { z } from "zod";
import { findAnalysis } from "./analyses.service.js";
import { errorResponse } from "../../middlewares/http.js";

export async function GET(request: Request, context: { params: Promise<Record<string, string>> }) {
  try {
    const id = z.uuid().parse((await context.params).id);
    const analysis = await findAnalysis(id);
    return analysis
      ? Response.json(analysis)
      : Response.json({ error: "Análise não encontrada." }, { status: 404 });
  } catch (error) {
    return errorResponse(error);
  }
}

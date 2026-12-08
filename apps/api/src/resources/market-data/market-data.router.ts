import * as controller from "./market-data.controller.js";
import type { Route } from "../../router/types.js";

export const marketDataRoutes: Route[] = [
  { pattern: /^\/ibovespa$/, parameters: [], handlers: { GET: controller.IBOVESPA } },
  { pattern: /^\/securities$/, parameters: [], handlers: { GET: controller.SEARCH } },
  {
    pattern: /^\/market\/([^/]+)$/,
    parameters: ["ticker"],
    handlers: { GET: controller.GET, POST: controller.POST },
  },
];

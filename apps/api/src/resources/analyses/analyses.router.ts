import * as controller from "./analyses.controller.js";
import * as detail from "./analyses-detail.controller.js";
import type { Route } from "../../router/types.js";

export const analysesRoutes: Route[] = [
  {
    pattern: /^\/analyses$/,
    parameters: [],
    handlers: { GET: controller.GET, POST: controller.POST },
  },
  { pattern: /^\/analyses\/([^/]+)$/, parameters: ["id"], handlers: { GET: detail.GET } },
];

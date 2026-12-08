import * as controller from "./portfolio.controller.js";
import type { Route } from "../../router/types.js";

export const portfolioRoutes: Route[] = [
  { pattern: /^\/portfolio\/history$/, parameters: [], handlers: { GET: controller.HISTORY } },
  {
    pattern: /^\/portfolio\/entries$/,
    parameters: [],
    handlers: { POST: controller.ENTRY, PUT: controller.ENTRY, DELETE: controller.ENTRY },
  },
  {
    pattern: /^\/portfolio\/assets$/,
    parameters: [],
    handlers: { GET: controller.SEARCH },
  },
  {
    pattern: /^\/portfolio$/,
    parameters: [],
    handlers: { GET: controller.GET, PUT: controller.PUT, DELETE: controller.DELETE },
  },
];

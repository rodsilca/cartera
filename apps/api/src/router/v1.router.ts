import { analysesRoutes } from "../resources/analyses/analyses.router.js";
import { marketDataRoutes } from "../resources/market-data/market-data.router.js";
import { portfolioRoutes } from "../resources/portfolio/portfolio.router.js";

export const routes = [...analysesRoutes, ...marketDataRoutes, ...portfolioRoutes];

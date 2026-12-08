import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  agentRules: false,
  distDir: process.env.NEXT_DIST_DIR ?? ".next",
  transpilePackages: ["@carteira/contracts", "@carteira/valuation"],
  poweredByHeader: false,
};

export default nextConfig;

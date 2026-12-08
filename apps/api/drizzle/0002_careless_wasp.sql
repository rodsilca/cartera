CREATE TABLE "portfolio_assets" (
	"ticker" text PRIMARY KEY NOT NULL,
	"asset_type" text NOT NULL,
	"name" text NOT NULL,
	"maturity_date" text,
	"quote" jsonb,
	"checked_at" timestamp with time zone,
	"issues" jsonb DEFAULT '[]'::jsonb NOT NULL,
	CONSTRAINT "portfolio_asset_type_valid" CHECK ("portfolio_assets"."asset_type" in ('stock', 'fii', 'etf', 'treasury', 'fixed_income'))
);
--> statement-breakpoint
ALTER TABLE "positions" DROP CONSTRAINT "positions_ticker_securities_ticker_fk";
--> statement-breakpoint
ALTER TABLE "positions" ALTER COLUMN "quantity" SET DATA TYPE numeric(38, 8);--> statement-breakpoint
INSERT INTO "portfolio_assets" ("ticker", "asset_type", "name")
SELECT p."ticker", 'stock', COALESCE(m."data"->'security'->>'companyName', c."name", p."ticker")
FROM "positions" p
LEFT JOIN "securities" s ON s."ticker" = p."ticker"
LEFT JOIN "companies" c ON c."cvm_code" = s."cvm_code"
LEFT JOIN "market_workspaces" m ON m."ticker" = p."ticker";
--> statement-breakpoint
ALTER TABLE "positions" ADD CONSTRAINT "positions_ticker_portfolio_assets_ticker_fk" FOREIGN KEY ("ticker") REFERENCES "public"."portfolio_assets"("ticker") ON DELETE no action ON UPDATE no action;

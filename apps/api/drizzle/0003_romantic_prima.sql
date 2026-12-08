CREATE TABLE "opening_balances" (
	"ticker" text PRIMARY KEY NOT NULL,
	"date" text NOT NULL,
	"quantity" numeric(38, 8) NOT NULL,
	"average_price" numeric(40, 16) NOT NULL
);
--> statement-breakpoint
CREATE TABLE "portfolio_entries" (
	"id" uuid PRIMARY KEY NOT NULL,
	"ticker" text NOT NULL,
	"side" text NOT NULL,
	"date" text NOT NULL,
	"quantity" numeric(38, 8) NOT NULL,
	"price" numeric(40, 16) NOT NULL,
	"costs" numeric(40, 16) NOT NULL,
	CONSTRAINT "entry_side_valid" CHECK ("portfolio_entries"."side" in ('buy', 'sell')),
	CONSTRAINT "entry_values_valid" CHECK ("portfolio_entries"."quantity" > 0 and "portfolio_entries"."price" >= 0 and "portfolio_entries"."costs" >= 0)
);
--> statement-breakpoint
CREATE TABLE "portfolio_observations" (
	"date" text PRIMARY KEY NOT NULL,
	"portfolio" jsonb NOT NULL,
	"captured_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "opening_balances" ADD CONSTRAINT "opening_balances_ticker_portfolio_assets_ticker_fk" FOREIGN KEY ("ticker") REFERENCES "public"."portfolio_assets"("ticker") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "portfolio_entries" ADD CONSTRAINT "portfolio_entries_ticker_portfolio_assets_ticker_fk" FOREIGN KEY ("ticker") REFERENCES "public"."portfolio_assets"("ticker") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "entries_ticker_date_idx" ON "portfolio_entries" USING btree ("ticker","date");
--> statement-breakpoint
INSERT INTO opening_balances (ticker, date, quantity, average_price)
SELECT ticker, to_char(now() AT TIME ZONE 'America/Manaus', 'YYYY-MM-DD'), quantity, average_price FROM positions;

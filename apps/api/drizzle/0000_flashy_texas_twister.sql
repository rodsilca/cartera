CREATE TABLE "analyses" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"name" text NOT NULL,
	"ticker" text NOT NULL,
	"model_version" text NOT NULL,
	"snapshot" jsonb NOT NULL,
	"result" jsonb NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "companies" (
	"cvm_code" integer PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"cnpj" text NOT NULL,
	CONSTRAINT "companies_cnpj_unique" UNIQUE("cnpj")
);
--> statement-breakpoint
CREATE TABLE "financial_observations" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"cvm_code" integer NOT NULL,
	"kind" text NOT NULL,
	"period" text NOT NULL,
	"version" text NOT NULL,
	"value" numeric(60, 20) NOT NULL,
	"observation" jsonb NOT NULL,
	"fingerprint" text NOT NULL,
	"collected_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "import_runs" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"cvm_code" integer NOT NULL,
	"status" text NOT NULL,
	"details" jsonb NOT NULL,
	"started_at" timestamp with time zone DEFAULT now() NOT NULL,
	"finished_at" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE "market_workspaces" (
	"ticker" text PRIMARY KEY NOT NULL,
	"data" jsonb NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "positions" (
	"ticker" text PRIMARY KEY NOT NULL,
	"quantity" numeric(30, 0) NOT NULL,
	"average_price" numeric(40, 16) NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "quantity_positive" CHECK ("positions"."quantity" > 0),
	CONSTRAINT "average_price_nonnegative" CHECK ("positions"."average_price" >= 0)
);
--> statement-breakpoint
CREATE TABLE "quotes" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"ticker" text NOT NULL,
	"price" numeric(40, 16) NOT NULL,
	"observation" jsonb NOT NULL,
	"collected_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "securities" (
	"ticker" text PRIMARY KEY NOT NULL,
	"cvm_code" integer NOT NULL,
	"share_class" text NOT NULL
);
--> statement-breakpoint
ALTER TABLE "analyses" ADD CONSTRAINT "analyses_ticker_securities_ticker_fk" FOREIGN KEY ("ticker") REFERENCES "public"."securities"("ticker") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "financial_observations" ADD CONSTRAINT "financial_observations_cvm_code_companies_cvm_code_fk" FOREIGN KEY ("cvm_code") REFERENCES "public"."companies"("cvm_code") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "import_runs" ADD CONSTRAINT "import_runs_cvm_code_companies_cvm_code_fk" FOREIGN KEY ("cvm_code") REFERENCES "public"."companies"("cvm_code") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "market_workspaces" ADD CONSTRAINT "market_workspaces_ticker_securities_ticker_fk" FOREIGN KEY ("ticker") REFERENCES "public"."securities"("ticker") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "positions" ADD CONSTRAINT "positions_ticker_securities_ticker_fk" FOREIGN KEY ("ticker") REFERENCES "public"."securities"("ticker") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "quotes" ADD CONSTRAINT "quotes_ticker_securities_ticker_fk" FOREIGN KEY ("ticker") REFERENCES "public"."securities"("ticker") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "securities" ADD CONSTRAINT "securities_cvm_code_companies_cvm_code_fk" FOREIGN KEY ("cvm_code") REFERENCES "public"."companies"("cvm_code") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "analyses_ticker_created_idx" ON "analyses" USING btree ("ticker","created_at");--> statement-breakpoint
CREATE UNIQUE INDEX "observations_fingerprint_idx" ON "financial_observations" USING btree ("fingerprint");--> statement-breakpoint
CREATE INDEX "observations_company_period_idx" ON "financial_observations" USING btree ("cvm_code","period");--> statement-breakpoint
CREATE INDEX "quotes_ticker_date_idx" ON "quotes" USING btree ("ticker","collected_at");
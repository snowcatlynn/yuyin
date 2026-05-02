CREATE TABLE "daily_bills" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "date" DATE NOT NULL,
  "order_count" INTEGER NOT NULL,
  "total_amount" DECIMAL(10, 2) NOT NULL,
  "total_player_income" DECIMAL(10, 2) NOT NULL,
  "platform_income" DECIMAL(10, 2) NOT NULL,
  "added_at" TIMESTAMPTZ(6) NOT NULL DEFAULT now(),
  "added_by" TEXT NOT NULL,
  CONSTRAINT "daily_bills_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "daily_bills_date_key" ON "daily_bills"("date");
CREATE INDEX "idx_daily_bills_date" ON "daily_bills"("date");


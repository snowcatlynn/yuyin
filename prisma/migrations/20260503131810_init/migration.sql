-- AlterTable
ALTER TABLE "orders" ADD COLUMN     "settled_at" TIMESTAMPTZ(6),
ADD COLUMN     "settled_by" TEXT,
ADD COLUMN     "settlement_id" UUID;

-- CreateTable
CREATE TABLE "settlements" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "created_by" TEXT NOT NULL,
    "start_completed_at" TIMESTAMPTZ(6) NOT NULL,
    "end_completed_at" TIMESTAMPTZ(6) NOT NULL,
    "order_count" INTEGER NOT NULL,
    "total_amount" DECIMAL(10,2) NOT NULL,
    "total_player_income" DECIMAL(10,2) NOT NULL,
    "platform_income" DECIMAL(10,2) NOT NULL,

    CONSTRAINT "settlements_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "idx_settlements_created_at" ON "settlements"("created_at");

-- CreateIndex
CREATE INDEX "idx_orders_settlement_id" ON "orders"("settlement_id");

-- AddForeignKey
ALTER TABLE "orders" ADD CONSTRAINT "orders_settlement_id_fkey" FOREIGN KEY ("settlement_id") REFERENCES "settlements"("id") ON DELETE SET NULL ON UPDATE CASCADE;

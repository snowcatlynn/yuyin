-- CreateTable
CREATE TABLE "users" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "username" TEXT NOT NULL,
    "display_name" TEXT NOT NULL,
    "passcode" TEXT NOT NULL,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "can_read_players" BOOLEAN NOT NULL DEFAULT false,
    "can_write_players" BOOLEAN NOT NULL DEFAULT false,
    "can_write_player_margin" BOOLEAN NOT NULL DEFAULT false,
    "can_write_player_rating" BOOLEAN NOT NULL DEFAULT false,
    "can_write_player_status" BOOLEAN NOT NULL DEFAULT false,
    "can_read_orders" BOOLEAN NOT NULL DEFAULT false,
    "can_write_orders" BOOLEAN NOT NULL DEFAULT false,
    "can_read_bills" BOOLEAN NOT NULL DEFAULT false,
    "can_write_bills" BOOLEAN NOT NULL DEFAULT false,
    "can_read_settlements" BOOLEAN NOT NULL DEFAULT false,
    "can_write_settlements" BOOLEAN NOT NULL DEFAULT false,
    "can_read_types" BOOLEAN NOT NULL DEFAULT false,
    "can_write_types" BOOLEAN NOT NULL DEFAULT false,

    CONSTRAINT "users_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "users_username_key" ON "users"("username");

-- CreateIndex
CREATE UNIQUE INDEX "users_passcode_key" ON "users"("passcode");

-- CreateIndex
CREATE INDEX "idx_users_passcode" ON "users"("passcode");

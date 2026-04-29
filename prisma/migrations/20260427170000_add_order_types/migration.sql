-- CreateTable
CREATE TABLE "order_types" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "code" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "is_system" BOOLEAN NOT NULL DEFAULT false,
    "enabled" BOOLEAN NOT NULL DEFAULT true,
    "sort_order" INTEGER NOT NULL DEFAULT 0,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "order_types_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "order_types_code_key" ON "order_types"("code");

-- CreateIndex
CREATE UNIQUE INDEX "order_types_name_key" ON "order_types"("name");

-- CreateIndex
CREATE INDEX "idx_order_types_enabled_sort_order" ON "order_types"("enabled", "sort_order");

-- CreateIndex
CREATE INDEX "idx_order_types_code" ON "order_types"("code");

-- Seed system order types
INSERT INTO "order_types" ("code", "name", "is_system", "enabled", "sort_order") VALUES
    ('confidential-experience', '机密体验单', true, true, 1),
    ('confidential-normal', '机密正常单', true, true, 2),
    ('top-secret-experience', '绝密体验单', true, true, 3),
    ('top-secret-normal', '绝密正常单', true, true, 4),
    ('companion', '陪玩单', true, true, 5),
    ('custom', '自定义', true, true, 6)
ON CONFLICT ("code") DO NOTHING;


-- CreateTable
CREATE TABLE "dispatch_sessions" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "name" TEXT NOT NULL,
    "token_hash" TEXT NOT NULL,
    "ip" TEXT,
    "user_agent" TEXT,
    "expires_at" TIMESTAMPTZ(6) NOT NULL,
    "revoked_at" TIMESTAMPTZ(6),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "dispatch_sessions_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "dispatch_sessions_token_hash_key" ON "dispatch_sessions"("token_hash");

-- CreateIndex
CREATE INDEX "idx_dispatch_sessions_name" ON "dispatch_sessions"("name");

-- CreateIndex
CREATE INDEX "idx_dispatch_sessions_expires_at" ON "dispatch_sessions"("expires_at");

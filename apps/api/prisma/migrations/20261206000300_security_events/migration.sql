-- CreateEnum
CREATE TYPE "security_event_type" AS ENUM ('SIGN_IN_SUCCEEDED', 'SIGN_IN_FAILED', 'SIGN_IN_BLOCKED', 'SIGNED_OUT', 'PASSWORD_RESET');

-- CreateTable
CREATE TABLE "security_events" (
    "id" UUID NOT NULL,
    "type" "security_event_type" NOT NULL,
    "account_id" UUID,
    "email_key" VARCHAR(254),
    "ip_address" VARCHAR(45),
    "correlation_id" VARCHAR(128),
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "security_events_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "security_events_email_key_type_created_at_idx" ON "security_events"("email_key", "type", "created_at");

-- CreateIndex
CREATE INDEX "security_events_account_id_idx" ON "security_events"("account_id");

-- AddForeignKey
ALTER TABLE "security_events" ADD CONSTRAINT "security_events_account_id_fkey" FOREIGN KEY ("account_id") REFERENCES "accounts"("id") ON DELETE RESTRICT ON UPDATE CASCADE;


-- Hand-written: failures and blocks always carry the attempted email (data-model.md SecurityEvent).
ALTER TABLE "security_events" ADD CONSTRAINT "security_events_email_key_chk" CHECK (
  "type" NOT IN ('SIGN_IN_FAILED', 'SIGN_IN_BLOCKED') OR "email_key" IS NOT NULL
);

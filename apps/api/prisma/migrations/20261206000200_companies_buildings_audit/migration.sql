-- CreateEnum
CREATE TYPE "company_status" AS ENUM ('ACTIVE', 'PAUSED', 'ARCHIVED');

-- CreateEnum
CREATE TYPE "primary_platform" AS ENUM ('YOUTUBE', 'INSTAGRAM', 'TIKTOK', 'FACEBOOK', 'X', 'OTHER');

-- CreateEnum
CREATE TYPE "frequency_period" AS ENUM ('DAY', 'WEEK', 'MONTH');

-- CreateEnum
CREATE TYPE "company_role" AS ENUM ('OWNER');

-- CreateEnum
CREATE TYPE "audit_action" AS ENUM ('COMPANY_CREATED', 'COMPANY_UPDATED', 'COMPANY_PAUSED', 'COMPANY_REACTIVATED', 'COMPANY_ARCHIVED', 'COMPANY_RESTORED', 'COMPANY_LOGO_CHANGED', 'COMPANY_LOGO_REMOVED');

-- CreateTable
CREATE TABLE "companies" (
    "id" UUID NOT NULL,
    "city_id" UUID NOT NULL,
    "name" VARCHAR(80) NOT NULL,
    "name_key" VARCHAR(80) NOT NULL,
    "description" VARCHAR(1000),
    "brand_display_name" VARCHAR(80),
    "brand_theme_id" VARCHAR(40) NOT NULL,
    "logo_object_key" TEXT,
    "content_niche" VARCHAR(120),
    "target_audience" VARCHAR(500),
    "locale" VARCHAR(35) NOT NULL DEFAULT 'pt-BR',
    "primary_platform" "primary_platform",
    "content_formats" VARCHAR(40)[] DEFAULT ARRAY[]::VARCHAR(40)[],
    "target_frequency_count" INTEGER,
    "target_frequency_period" "frequency_period",
    "publication_notes" VARCHAR(500),
    "status" "company_status" NOT NULL DEFAULT 'ACTIVE',
    "version" INTEGER NOT NULL DEFAULT 1,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,
    "archived_at" TIMESTAMPTZ(3),

    CONSTRAINT "companies_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "company_permissions" (
    "account_id" UUID NOT NULL,
    "company_id" UUID NOT NULL,
    "role" "company_role" NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "company_permissions_pkey" PRIMARY KEY ("account_id","company_id")
);

-- CreateTable
CREATE TABLE "buildings" (
    "company_id" UUID NOT NULL,
    "city_id" UUID NOT NULL,
    "plot_index" INTEGER NOT NULL,
    "variant_id" VARCHAR(40) NOT NULL,

    CONSTRAINT "buildings_pkey" PRIMARY KEY ("company_id")
);

-- CreateTable
CREATE TABLE "audit_entries" (
    "id" UUID NOT NULL,
    "company_id" UUID NOT NULL,
    "actor_account_id" UUID NOT NULL,
    "action" "audit_action" NOT NULL,
    "changes" JSONB NOT NULL DEFAULT '{}',
    "correlation_id" VARCHAR(128) NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "audit_entries_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "companies_city_id_status_idx" ON "companies"("city_id", "status");

-- CreateIndex
CREATE UNIQUE INDEX "companies_city_id_name_key_key" ON "companies"("city_id", "name_key");

-- CreateIndex
CREATE INDEX "company_permissions_company_id_idx" ON "company_permissions"("company_id");

-- CreateIndex
CREATE UNIQUE INDEX "buildings_city_id_plot_index_key" ON "buildings"("city_id", "plot_index");

-- CreateIndex
CREATE INDEX "audit_entries_company_id_created_at_idx" ON "audit_entries"("company_id", "created_at" DESC);

-- CreateIndex
CREATE INDEX "audit_entries_actor_account_id_idx" ON "audit_entries"("actor_account_id");

-- AddForeignKey
ALTER TABLE "companies" ADD CONSTRAINT "companies_city_id_fkey" FOREIGN KEY ("city_id") REFERENCES "cities"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "company_permissions" ADD CONSTRAINT "company_permissions_account_id_fkey" FOREIGN KEY ("account_id") REFERENCES "accounts"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "company_permissions" ADD CONSTRAINT "company_permissions_company_id_fkey" FOREIGN KEY ("company_id") REFERENCES "companies"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "buildings" ADD CONSTRAINT "buildings_company_id_fkey" FOREIGN KEY ("company_id") REFERENCES "companies"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "buildings" ADD CONSTRAINT "buildings_city_id_fkey" FOREIGN KEY ("city_id") REFERENCES "cities"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "audit_entries" ADD CONSTRAINT "audit_entries_company_id_fkey" FOREIGN KEY ("company_id") REFERENCES "companies"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "audit_entries" ADD CONSTRAINT "audit_entries_actor_account_id_fkey" FOREIGN KEY ("actor_account_id") REFERENCES "accounts"("id") ON DELETE RESTRICT ON UPDATE CASCADE;


-- Hand-written: rules Prisma cannot express (data-model.md Company, Building).
-- Normalization of `name_key` (trim + lower-case) happens in the domain layer.
ALTER TABLE "companies" ADD CONSTRAINT "companies_name_chk" CHECK (char_length(btrim("name")) >= 2 AND "name" = btrim("name"));
ALTER TABLE "companies" ADD CONSTRAINT "companies_name_key_chk" CHECK ("name_key" <> '' AND "name_key" = btrim("name_key"));
ALTER TABLE "companies" ADD CONSTRAINT "companies_content_formats_chk" CHECK ("content_formats" IS NOT NULL AND cardinality("content_formats") <= 10);
ALTER TABLE "companies" ADD CONSTRAINT "companies_target_frequency_chk" CHECK (
  ("target_frequency_count" IS NULL AND "target_frequency_period" IS NULL)
  OR ("target_frequency_count" BETWEEN 1 AND 100 AND "target_frequency_period" IS NOT NULL)
);
ALTER TABLE "companies" ADD CONSTRAINT "companies_version_chk" CHECK ("version" >= 1);
-- `archived_at` is set exactly while the company is archived.
ALTER TABLE "companies" ADD CONSTRAINT "companies_archived_at_chk" CHECK (("status" = 'ARCHIVED') = ("archived_at" IS NOT NULL));
ALTER TABLE "buildings" ADD CONSTRAINT "buildings_plot_index_chk" CHECK ("plot_index" >= 0);

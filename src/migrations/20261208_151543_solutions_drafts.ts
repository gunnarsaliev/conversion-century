import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

import { backfillVersions } from './helpers/backfillVersions'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   CREATE TYPE "public"."enum_solutions_status" AS ENUM('draft', 'published');
  CREATE TYPE "public"."enum__solutions_v_version_status" AS ENUM('draft', 'published');
  CREATE TYPE "public"."enum__solutions_v_published_locale" AS ENUM('en', 'bg');
  CREATE TABLE "_solutions_v_version_hero_highlights" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_uuid" varchar
  );
  
  CREATE TABLE "_solutions_v_version_hero_highlights_locales" (
  	"text" varchar,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" integer NOT NULL
  );
  
  CREATE TABLE "_solutions_v_version_concerns_items" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_uuid" varchar
  );
  
  CREATE TABLE "_solutions_v_version_concerns_items_locales" (
  	"title" varchar,
  	"description" varchar,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" integer NOT NULL
  );
  
  CREATE TABLE "_solutions_v_version_audience_list" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_uuid" varchar
  );
  
  CREATE TABLE "_solutions_v_version_audience_list_locales" (
  	"text" varchar,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" integer NOT NULL
  );
  
  CREATE TABLE "_solutions_v_version_partner_needs_list" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_uuid" varchar
  );
  
  CREATE TABLE "_solutions_v_version_partner_needs_list_locales" (
  	"text" varchar,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" integer NOT NULL
  );
  
  CREATE TABLE "_solutions_v_version_why_us_items" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_uuid" varchar
  );
  
  CREATE TABLE "_solutions_v_version_why_us_items_locales" (
  	"title" varchar,
  	"description" varchar,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" integer NOT NULL
  );
  
  CREATE TABLE "_solutions_v_version_includes_items" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_uuid" varchar
  );
  
  CREATE TABLE "_solutions_v_version_includes_items_locales" (
  	"title" varchar,
  	"paragraphs" varchar,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" integer NOT NULL
  );
  
  CREATE TABLE "_solutions_v_version_outcomes_items" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_uuid" varchar
  );
  
  CREATE TABLE "_solutions_v_version_outcomes_items_locales" (
  	"title" varchar,
  	"description" varchar,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" integer NOT NULL
  );
  
  CREATE TABLE "_solutions_v_version_process_steps" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_uuid" varchar
  );
  
  CREATE TABLE "_solutions_v_version_process_steps_locales" (
  	"title" varchar,
  	"description" varchar,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" integer NOT NULL
  );
  
  CREATE TABLE "_solutions_v_version_team_extension_list" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_uuid" varchar
  );
  
  CREATE TABLE "_solutions_v_version_team_extension_list_locales" (
  	"text" varchar,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" integer NOT NULL
  );
  
  CREATE TABLE "_solutions_v_version_faq_items" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_uuid" varchar
  );
  
  CREATE TABLE "_solutions_v_version_faq_items_locales" (
  	"question" varchar,
  	"answer" varchar,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" integer NOT NULL
  );
  
  CREATE TABLE "_solutions_v" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"parent_id" integer,
  	"version_image_id" integer,
  	"version_meta_image_id" integer,
  	"version_meta_noindex" boolean DEFAULT false,
  	"version_updated_at" timestamp(3) with time zone,
  	"version_created_at" timestamp(3) with time zone,
  	"version__status" "enum__solutions_v_version_status" DEFAULT 'draft',
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"snapshot" boolean,
  	"published_locale" "enum__solutions_v_published_locale",
  	"latest" boolean,
  	"autosave" boolean
  );
  
  CREATE TABLE "_solutions_v_locales" (
  	"version_name" varchar,
  	"version_generate_slug" boolean DEFAULT true,
  	"version_slug" varchar,
  	"version_hero_eyebrow" varchar,
  	"version_hero_heading" varchar,
  	"version_hero_paragraphs" varchar,
  	"version_concerns_heading" varchar,
  	"version_business_growth_eyebrow" varchar,
  	"version_business_growth_heading" varchar,
  	"version_business_growth_lead" varchar,
  	"version_business_growth_paragraphs" varchar,
  	"version_audience_heading" varchar,
  	"version_audience_paragraphs" varchar,
  	"version_audience_list_intro" varchar,
  	"version_partner_needs_heading" varchar,
  	"version_partner_needs_paragraphs" varchar,
  	"version_partner_needs_list_intro" varchar,
  	"version_why_us_heading" varchar,
  	"version_includes_heading" varchar,
  	"version_includes_description" varchar,
  	"version_outcomes_heading" varchar,
  	"version_outcomes_description" varchar,
  	"version_process_heading" varchar,
  	"version_process_note" varchar,
  	"version_team_extension_heading" varchar,
  	"version_team_extension_paragraphs" varchar,
  	"version_team_extension_list_intro" varchar,
  	"version_faq_heading" varchar,
  	"version_consultation_heading" varchar,
  	"version_consultation_description" varchar,
  	"version_meta_title" varchar,
  	"version_meta_description" varchar,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" integer NOT NULL
  );
  
  ALTER TABLE "solutions_hero_highlights_locales" ALTER COLUMN "text" DROP NOT NULL;
  ALTER TABLE "solutions_concerns_items_locales" ALTER COLUMN "title" DROP NOT NULL;
  ALTER TABLE "solutions_audience_list_locales" ALTER COLUMN "text" DROP NOT NULL;
  ALTER TABLE "solutions_partner_needs_list_locales" ALTER COLUMN "text" DROP NOT NULL;
  ALTER TABLE "solutions_why_us_items_locales" ALTER COLUMN "title" DROP NOT NULL;
  ALTER TABLE "solutions_includes_items_locales" ALTER COLUMN "title" DROP NOT NULL;
  ALTER TABLE "solutions_outcomes_items_locales" ALTER COLUMN "title" DROP NOT NULL;
  ALTER TABLE "solutions_process_steps_locales" ALTER COLUMN "title" DROP NOT NULL;
  ALTER TABLE "solutions_team_extension_list_locales" ALTER COLUMN "text" DROP NOT NULL;
  ALTER TABLE "solutions_faq_items_locales" ALTER COLUMN "question" DROP NOT NULL;
  ALTER TABLE "solutions_faq_items_locales" ALTER COLUMN "answer" DROP NOT NULL;
  ALTER TABLE "solutions_locales" ALTER COLUMN "name" DROP NOT NULL;
  ALTER TABLE "solutions_locales" ALTER COLUMN "slug" DROP NOT NULL;
  ALTER TABLE "solutions" ADD COLUMN "_status" "enum_solutions_status" DEFAULT 'draft';
  -- Every existing solution is live: keep it published, not a draft.
  UPDATE "solutions" SET "_status" = 'published';
  ALTER TABLE "_solutions_v_version_hero_highlights" ADD CONSTRAINT "_solutions_v_version_hero_highlights_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_solutions_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_solutions_v_version_hero_highlights_locales" ADD CONSTRAINT "_solutions_v_version_hero_highlights_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_solutions_v_version_hero_highlights"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_solutions_v_version_concerns_items" ADD CONSTRAINT "_solutions_v_version_concerns_items_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_solutions_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_solutions_v_version_concerns_items_locales" ADD CONSTRAINT "_solutions_v_version_concerns_items_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_solutions_v_version_concerns_items"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_solutions_v_version_audience_list" ADD CONSTRAINT "_solutions_v_version_audience_list_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_solutions_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_solutions_v_version_audience_list_locales" ADD CONSTRAINT "_solutions_v_version_audience_list_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_solutions_v_version_audience_list"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_solutions_v_version_partner_needs_list" ADD CONSTRAINT "_solutions_v_version_partner_needs_list_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_solutions_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_solutions_v_version_partner_needs_list_locales" ADD CONSTRAINT "_solutions_v_version_partner_needs_list_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_solutions_v_version_partner_needs_list"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_solutions_v_version_why_us_items" ADD CONSTRAINT "_solutions_v_version_why_us_items_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_solutions_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_solutions_v_version_why_us_items_locales" ADD CONSTRAINT "_solutions_v_version_why_us_items_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_solutions_v_version_why_us_items"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_solutions_v_version_includes_items" ADD CONSTRAINT "_solutions_v_version_includes_items_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_solutions_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_solutions_v_version_includes_items_locales" ADD CONSTRAINT "_solutions_v_version_includes_items_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_solutions_v_version_includes_items"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_solutions_v_version_outcomes_items" ADD CONSTRAINT "_solutions_v_version_outcomes_items_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_solutions_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_solutions_v_version_outcomes_items_locales" ADD CONSTRAINT "_solutions_v_version_outcomes_items_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_solutions_v_version_outcomes_items"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_solutions_v_version_process_steps" ADD CONSTRAINT "_solutions_v_version_process_steps_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_solutions_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_solutions_v_version_process_steps_locales" ADD CONSTRAINT "_solutions_v_version_process_steps_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_solutions_v_version_process_steps"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_solutions_v_version_team_extension_list" ADD CONSTRAINT "_solutions_v_version_team_extension_list_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_solutions_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_solutions_v_version_team_extension_list_locales" ADD CONSTRAINT "_solutions_v_version_team_extension_list_locales_parent_i_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_solutions_v_version_team_extension_list"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_solutions_v_version_faq_items" ADD CONSTRAINT "_solutions_v_version_faq_items_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_solutions_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_solutions_v_version_faq_items_locales" ADD CONSTRAINT "_solutions_v_version_faq_items_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_solutions_v_version_faq_items"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_solutions_v" ADD CONSTRAINT "_solutions_v_parent_id_solutions_id_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."solutions"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_solutions_v" ADD CONSTRAINT "_solutions_v_version_image_id_media_id_fk" FOREIGN KEY ("version_image_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_solutions_v" ADD CONSTRAINT "_solutions_v_version_meta_image_id_media_id_fk" FOREIGN KEY ("version_meta_image_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_solutions_v_locales" ADD CONSTRAINT "_solutions_v_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_solutions_v"("id") ON DELETE cascade ON UPDATE no action;
  CREATE INDEX "_solutions_v_version_hero_highlights_order_idx" ON "_solutions_v_version_hero_highlights" USING btree ("_order");
  CREATE INDEX "_solutions_v_version_hero_highlights_parent_id_idx" ON "_solutions_v_version_hero_highlights" USING btree ("_parent_id");
  CREATE UNIQUE INDEX "_solutions_v_version_hero_highlights_locales_locale_parent_i" ON "_solutions_v_version_hero_highlights_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "_solutions_v_version_concerns_items_order_idx" ON "_solutions_v_version_concerns_items" USING btree ("_order");
  CREATE INDEX "_solutions_v_version_concerns_items_parent_id_idx" ON "_solutions_v_version_concerns_items" USING btree ("_parent_id");
  CREATE UNIQUE INDEX "_solutions_v_version_concerns_items_locales_locale_parent_id" ON "_solutions_v_version_concerns_items_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "_solutions_v_version_audience_list_order_idx" ON "_solutions_v_version_audience_list" USING btree ("_order");
  CREATE INDEX "_solutions_v_version_audience_list_parent_id_idx" ON "_solutions_v_version_audience_list" USING btree ("_parent_id");
  CREATE UNIQUE INDEX "_solutions_v_version_audience_list_locales_locale_parent_id_" ON "_solutions_v_version_audience_list_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "_solutions_v_version_partner_needs_list_order_idx" ON "_solutions_v_version_partner_needs_list" USING btree ("_order");
  CREATE INDEX "_solutions_v_version_partner_needs_list_parent_id_idx" ON "_solutions_v_version_partner_needs_list" USING btree ("_parent_id");
  CREATE UNIQUE INDEX "_solutions_v_version_partner_needs_list_locales_locale_paren" ON "_solutions_v_version_partner_needs_list_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "_solutions_v_version_why_us_items_order_idx" ON "_solutions_v_version_why_us_items" USING btree ("_order");
  CREATE INDEX "_solutions_v_version_why_us_items_parent_id_idx" ON "_solutions_v_version_why_us_items" USING btree ("_parent_id");
  CREATE UNIQUE INDEX "_solutions_v_version_why_us_items_locales_locale_parent_id_u" ON "_solutions_v_version_why_us_items_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "_solutions_v_version_includes_items_order_idx" ON "_solutions_v_version_includes_items" USING btree ("_order");
  CREATE INDEX "_solutions_v_version_includes_items_parent_id_idx" ON "_solutions_v_version_includes_items" USING btree ("_parent_id");
  CREATE UNIQUE INDEX "_solutions_v_version_includes_items_locales_locale_parent_id" ON "_solutions_v_version_includes_items_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "_solutions_v_version_outcomes_items_order_idx" ON "_solutions_v_version_outcomes_items" USING btree ("_order");
  CREATE INDEX "_solutions_v_version_outcomes_items_parent_id_idx" ON "_solutions_v_version_outcomes_items" USING btree ("_parent_id");
  CREATE UNIQUE INDEX "_solutions_v_version_outcomes_items_locales_locale_parent_id" ON "_solutions_v_version_outcomes_items_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "_solutions_v_version_process_steps_order_idx" ON "_solutions_v_version_process_steps" USING btree ("_order");
  CREATE INDEX "_solutions_v_version_process_steps_parent_id_idx" ON "_solutions_v_version_process_steps" USING btree ("_parent_id");
  CREATE UNIQUE INDEX "_solutions_v_version_process_steps_locales_locale_parent_id_" ON "_solutions_v_version_process_steps_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "_solutions_v_version_team_extension_list_order_idx" ON "_solutions_v_version_team_extension_list" USING btree ("_order");
  CREATE INDEX "_solutions_v_version_team_extension_list_parent_id_idx" ON "_solutions_v_version_team_extension_list" USING btree ("_parent_id");
  CREATE UNIQUE INDEX "_solutions_v_version_team_extension_list_locales_locale_pare" ON "_solutions_v_version_team_extension_list_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "_solutions_v_version_faq_items_order_idx" ON "_solutions_v_version_faq_items" USING btree ("_order");
  CREATE INDEX "_solutions_v_version_faq_items_parent_id_idx" ON "_solutions_v_version_faq_items" USING btree ("_parent_id");
  CREATE UNIQUE INDEX "_solutions_v_version_faq_items_locales_locale_parent_id_uniq" ON "_solutions_v_version_faq_items_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "_solutions_v_parent_idx" ON "_solutions_v" USING btree ("parent_id");
  CREATE INDEX "_solutions_v_version_version_image_idx" ON "_solutions_v" USING btree ("version_image_id");
  CREATE INDEX "_solutions_v_version_meta_version_meta_image_idx" ON "_solutions_v" USING btree ("version_meta_image_id");
  CREATE INDEX "_solutions_v_version_version_updated_at_idx" ON "_solutions_v" USING btree ("version_updated_at");
  CREATE INDEX "_solutions_v_version_version_created_at_idx" ON "_solutions_v" USING btree ("version_created_at");
  CREATE INDEX "_solutions_v_version_version__status_idx" ON "_solutions_v" USING btree ("version__status");
  CREATE INDEX "_solutions_v_created_at_idx" ON "_solutions_v" USING btree ("created_at");
  CREATE INDEX "_solutions_v_updated_at_idx" ON "_solutions_v" USING btree ("updated_at");
  CREATE INDEX "_solutions_v_snapshot_idx" ON "_solutions_v" USING btree ("snapshot");
  CREATE INDEX "_solutions_v_published_locale_idx" ON "_solutions_v" USING btree ("published_locale");
  CREATE INDEX "_solutions_v_latest_idx" ON "_solutions_v" USING btree ("latest");
  CREATE INDEX "_solutions_v_autosave_idx" ON "_solutions_v" USING btree ("autosave");
  CREATE INDEX "_solutions_v_version_version_slug_idx" ON "_solutions_v_locales" USING btree ("version_slug","_locale");
  CREATE UNIQUE INDEX "_solutions_v_locales_locale_parent_id_unique" ON "_solutions_v_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "solutions__status_idx" ON "solutions" USING btree ("_status");`)

  // Give each existing solution a published version, so it shows in the
  // admin list (which reads `_solutions_v` once drafts are on).
  await backfillVersions({ collection: 'solutions', db, payload, req })
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "_solutions_v_version_hero_highlights" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "_solutions_v_version_hero_highlights_locales" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "_solutions_v_version_concerns_items" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "_solutions_v_version_concerns_items_locales" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "_solutions_v_version_audience_list" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "_solutions_v_version_audience_list_locales" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "_solutions_v_version_partner_needs_list" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "_solutions_v_version_partner_needs_list_locales" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "_solutions_v_version_why_us_items" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "_solutions_v_version_why_us_items_locales" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "_solutions_v_version_includes_items" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "_solutions_v_version_includes_items_locales" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "_solutions_v_version_outcomes_items" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "_solutions_v_version_outcomes_items_locales" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "_solutions_v_version_process_steps" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "_solutions_v_version_process_steps_locales" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "_solutions_v_version_team_extension_list" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "_solutions_v_version_team_extension_list_locales" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "_solutions_v_version_faq_items" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "_solutions_v_version_faq_items_locales" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "_solutions_v" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "_solutions_v_locales" DISABLE ROW LEVEL SECURITY;
  DROP TABLE "_solutions_v_version_hero_highlights" CASCADE;
  DROP TABLE "_solutions_v_version_hero_highlights_locales" CASCADE;
  DROP TABLE "_solutions_v_version_concerns_items" CASCADE;
  DROP TABLE "_solutions_v_version_concerns_items_locales" CASCADE;
  DROP TABLE "_solutions_v_version_audience_list" CASCADE;
  DROP TABLE "_solutions_v_version_audience_list_locales" CASCADE;
  DROP TABLE "_solutions_v_version_partner_needs_list" CASCADE;
  DROP TABLE "_solutions_v_version_partner_needs_list_locales" CASCADE;
  DROP TABLE "_solutions_v_version_why_us_items" CASCADE;
  DROP TABLE "_solutions_v_version_why_us_items_locales" CASCADE;
  DROP TABLE "_solutions_v_version_includes_items" CASCADE;
  DROP TABLE "_solutions_v_version_includes_items_locales" CASCADE;
  DROP TABLE "_solutions_v_version_outcomes_items" CASCADE;
  DROP TABLE "_solutions_v_version_outcomes_items_locales" CASCADE;
  DROP TABLE "_solutions_v_version_process_steps" CASCADE;
  DROP TABLE "_solutions_v_version_process_steps_locales" CASCADE;
  DROP TABLE "_solutions_v_version_team_extension_list" CASCADE;
  DROP TABLE "_solutions_v_version_team_extension_list_locales" CASCADE;
  DROP TABLE "_solutions_v_version_faq_items" CASCADE;
  DROP TABLE "_solutions_v_version_faq_items_locales" CASCADE;
  DROP TABLE "_solutions_v" CASCADE;
  DROP TABLE "_solutions_v_locales" CASCADE;
  DROP INDEX "solutions__status_idx";
  ALTER TABLE "solutions_hero_highlights_locales" ALTER COLUMN "text" SET NOT NULL;
  ALTER TABLE "solutions_concerns_items_locales" ALTER COLUMN "title" SET NOT NULL;
  ALTER TABLE "solutions_audience_list_locales" ALTER COLUMN "text" SET NOT NULL;
  ALTER TABLE "solutions_partner_needs_list_locales" ALTER COLUMN "text" SET NOT NULL;
  ALTER TABLE "solutions_why_us_items_locales" ALTER COLUMN "title" SET NOT NULL;
  ALTER TABLE "solutions_includes_items_locales" ALTER COLUMN "title" SET NOT NULL;
  ALTER TABLE "solutions_outcomes_items_locales" ALTER COLUMN "title" SET NOT NULL;
  ALTER TABLE "solutions_process_steps_locales" ALTER COLUMN "title" SET NOT NULL;
  ALTER TABLE "solutions_team_extension_list_locales" ALTER COLUMN "text" SET NOT NULL;
  ALTER TABLE "solutions_faq_items_locales" ALTER COLUMN "question" SET NOT NULL;
  ALTER TABLE "solutions_faq_items_locales" ALTER COLUMN "answer" SET NOT NULL;
  ALTER TABLE "solutions_locales" ALTER COLUMN "name" SET NOT NULL;
  ALTER TABLE "solutions_locales" ALTER COLUMN "slug" SET NOT NULL;
  ALTER TABLE "solutions" DROP COLUMN "_status";
  DROP TYPE "public"."enum_solutions_status";
  DROP TYPE "public"."enum__solutions_v_version_status";
  DROP TYPE "public"."enum__solutions_v_published_locale";`)
}

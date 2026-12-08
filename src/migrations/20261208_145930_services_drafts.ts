import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   CREATE TYPE "public"."enum_services_status" AS ENUM('draft', 'published');
  CREATE TYPE "public"."enum__services_v_version_status" AS ENUM('draft', 'published');
  CREATE TYPE "public"."enum__services_v_published_locale" AS ENUM('en', 'bg');
  CREATE TABLE "_services_v_version_hero_highlights" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_uuid" varchar
  );
  
  CREATE TABLE "_services_v_version_hero_highlights_locales" (
  	"text" varchar,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" integer NOT NULL
  );
  
  CREATE TABLE "_services_v_version_includes_items" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_uuid" varchar
  );
  
  CREATE TABLE "_services_v_version_includes_items_locales" (
  	"title" varchar,
  	"paragraphs" varchar,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" integer NOT NULL
  );
  
  CREATE TABLE "_services_v_version_priorities_list" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_uuid" varchar
  );
  
  CREATE TABLE "_services_v_version_priorities_list_locales" (
  	"text" varchar,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" integer NOT NULL
  );
  
  CREATE TABLE "_services_v_version_process_steps" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_uuid" varchar
  );
  
  CREATE TABLE "_services_v_version_process_steps_locales" (
  	"title" varchar,
  	"description" varchar,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" integer NOT NULL
  );
  
  CREATE TABLE "_services_v_version_fit_right_choice_list" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_uuid" varchar
  );
  
  CREATE TABLE "_services_v_version_fit_right_choice_list_locales" (
  	"text" varchar,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" integer NOT NULL
  );
  
  CREATE TABLE "_services_v_version_why_us_items" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_uuid" varchar
  );
  
  CREATE TABLE "_services_v_version_why_us_items_locales" (
  	"title" varchar,
  	"description" varchar,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" integer NOT NULL
  );
  
  CREATE TABLE "_services_v_version_measurement_list" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_uuid" varchar
  );
  
  CREATE TABLE "_services_v_version_measurement_list_locales" (
  	"text" varchar,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" integer NOT NULL
  );
  
  CREATE TABLE "_services_v_version_team_extension_list" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_uuid" varchar
  );
  
  CREATE TABLE "_services_v_version_team_extension_list_locales" (
  	"text" varchar,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" integer NOT NULL
  );
  
  CREATE TABLE "_services_v_version_faq_items" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_uuid" varchar
  );
  
  CREATE TABLE "_services_v_version_faq_items_locales" (
  	"question" varchar,
  	"answer" varchar,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" integer NOT NULL
  );
  
  CREATE TABLE "_services_v" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"parent_id" integer,
  	"version_image_id" integer,
  	"version_price" numeric,
  	"version_fit_not_right_cta_href" varchar,
  	"version_meta_image_id" integer,
  	"version_meta_noindex" boolean DEFAULT false,
  	"version_updated_at" timestamp(3) with time zone,
  	"version_created_at" timestamp(3) with time zone,
  	"version__status" "enum__services_v_version_status" DEFAULT 'draft',
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"snapshot" boolean,
  	"published_locale" "enum__services_v_published_locale",
  	"latest" boolean,
  	"autosave" boolean
  );
  
  CREATE TABLE "_services_v_locales" (
  	"version_name" varchar,
  	"version_generate_slug" boolean DEFAULT true,
  	"version_slug" varchar,
  	"version_hero_eyebrow" varchar,
  	"version_hero_heading" varchar,
  	"version_hero_description" varchar,
  	"version_partnership_eyebrow" varchar,
  	"version_partnership_heading" varchar,
  	"version_partnership_paragraphs" varchar,
  	"version_what_is_heading" varchar,
  	"version_what_is_paragraphs" varchar,
  	"version_includes_heading" varchar,
  	"version_includes_description" varchar,
  	"version_priorities_heading" varchar,
  	"version_priorities_paragraphs" varchar,
  	"version_priorities_list_intro" varchar,
  	"version_process_heading" varchar,
  	"version_process_note" varchar,
  	"version_fit_right_choice_heading" varchar,
  	"version_fit_right_choice_list_intro" varchar,
  	"version_fit_not_right_heading" varchar,
  	"version_fit_not_right_paragraphs" varchar,
  	"version_fit_not_right_cta_label" varchar,
  	"version_why_us_heading" varchar,
  	"version_measurement_heading" varchar,
  	"version_measurement_paragraphs" varchar,
  	"version_measurement_list_intro" varchar,
  	"version_team_extension_heading" varchar,
  	"version_team_extension_paragraphs" varchar,
  	"version_team_extension_list_intro" varchar,
  	"version_faq_heading" varchar,
  	"version_meta_title" varchar,
  	"version_meta_description" varchar,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" integer NOT NULL
  );
  
  ALTER TABLE "services_hero_highlights_locales" ALTER COLUMN "text" DROP NOT NULL;
  ALTER TABLE "services_includes_items_locales" ALTER COLUMN "title" DROP NOT NULL;
  ALTER TABLE "services_priorities_list_locales" ALTER COLUMN "text" DROP NOT NULL;
  ALTER TABLE "services_process_steps_locales" ALTER COLUMN "title" DROP NOT NULL;
  ALTER TABLE "services_fit_right_choice_list_locales" ALTER COLUMN "text" DROP NOT NULL;
  ALTER TABLE "services_why_us_items_locales" ALTER COLUMN "title" DROP NOT NULL;
  ALTER TABLE "services_measurement_list_locales" ALTER COLUMN "text" DROP NOT NULL;
  ALTER TABLE "services_team_extension_list_locales" ALTER COLUMN "text" DROP NOT NULL;
  ALTER TABLE "services_faq_items_locales" ALTER COLUMN "question" DROP NOT NULL;
  ALTER TABLE "services_faq_items_locales" ALTER COLUMN "answer" DROP NOT NULL;
  ALTER TABLE "services_locales" ALTER COLUMN "name" DROP NOT NULL;
  ALTER TABLE "services_locales" ALTER COLUMN "slug" DROP NOT NULL;
  ALTER TABLE "services" ADD COLUMN "_status" "enum_services_status" DEFAULT 'draft';
  -- Every existing service is live: keep it published, not a draft.
  UPDATE "services" SET "_status" = 'published';
  ALTER TABLE "_services_v_version_hero_highlights" ADD CONSTRAINT "_services_v_version_hero_highlights_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_services_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_services_v_version_hero_highlights_locales" ADD CONSTRAINT "_services_v_version_hero_highlights_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_services_v_version_hero_highlights"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_services_v_version_includes_items" ADD CONSTRAINT "_services_v_version_includes_items_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_services_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_services_v_version_includes_items_locales" ADD CONSTRAINT "_services_v_version_includes_items_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_services_v_version_includes_items"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_services_v_version_priorities_list" ADD CONSTRAINT "_services_v_version_priorities_list_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_services_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_services_v_version_priorities_list_locales" ADD CONSTRAINT "_services_v_version_priorities_list_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_services_v_version_priorities_list"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_services_v_version_process_steps" ADD CONSTRAINT "_services_v_version_process_steps_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_services_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_services_v_version_process_steps_locales" ADD CONSTRAINT "_services_v_version_process_steps_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_services_v_version_process_steps"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_services_v_version_fit_right_choice_list" ADD CONSTRAINT "_services_v_version_fit_right_choice_list_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_services_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_services_v_version_fit_right_choice_list_locales" ADD CONSTRAINT "_services_v_version_fit_right_choice_list_locales_parent__fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_services_v_version_fit_right_choice_list"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_services_v_version_why_us_items" ADD CONSTRAINT "_services_v_version_why_us_items_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_services_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_services_v_version_why_us_items_locales" ADD CONSTRAINT "_services_v_version_why_us_items_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_services_v_version_why_us_items"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_services_v_version_measurement_list" ADD CONSTRAINT "_services_v_version_measurement_list_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_services_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_services_v_version_measurement_list_locales" ADD CONSTRAINT "_services_v_version_measurement_list_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_services_v_version_measurement_list"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_services_v_version_team_extension_list" ADD CONSTRAINT "_services_v_version_team_extension_list_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_services_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_services_v_version_team_extension_list_locales" ADD CONSTRAINT "_services_v_version_team_extension_list_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_services_v_version_team_extension_list"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_services_v_version_faq_items" ADD CONSTRAINT "_services_v_version_faq_items_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_services_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_services_v_version_faq_items_locales" ADD CONSTRAINT "_services_v_version_faq_items_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_services_v_version_faq_items"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_services_v" ADD CONSTRAINT "_services_v_parent_id_services_id_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."services"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_services_v" ADD CONSTRAINT "_services_v_version_image_id_media_id_fk" FOREIGN KEY ("version_image_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_services_v" ADD CONSTRAINT "_services_v_version_meta_image_id_media_id_fk" FOREIGN KEY ("version_meta_image_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_services_v_locales" ADD CONSTRAINT "_services_v_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_services_v"("id") ON DELETE cascade ON UPDATE no action;
  CREATE INDEX "_services_v_version_hero_highlights_order_idx" ON "_services_v_version_hero_highlights" USING btree ("_order");
  CREATE INDEX "_services_v_version_hero_highlights_parent_id_idx" ON "_services_v_version_hero_highlights" USING btree ("_parent_id");
  CREATE UNIQUE INDEX "_services_v_version_hero_highlights_locales_locale_parent_id" ON "_services_v_version_hero_highlights_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "_services_v_version_includes_items_order_idx" ON "_services_v_version_includes_items" USING btree ("_order");
  CREATE INDEX "_services_v_version_includes_items_parent_id_idx" ON "_services_v_version_includes_items" USING btree ("_parent_id");
  CREATE UNIQUE INDEX "_services_v_version_includes_items_locales_locale_parent_id_" ON "_services_v_version_includes_items_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "_services_v_version_priorities_list_order_idx" ON "_services_v_version_priorities_list" USING btree ("_order");
  CREATE INDEX "_services_v_version_priorities_list_parent_id_idx" ON "_services_v_version_priorities_list" USING btree ("_parent_id");
  CREATE UNIQUE INDEX "_services_v_version_priorities_list_locales_locale_parent_id" ON "_services_v_version_priorities_list_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "_services_v_version_process_steps_order_idx" ON "_services_v_version_process_steps" USING btree ("_order");
  CREATE INDEX "_services_v_version_process_steps_parent_id_idx" ON "_services_v_version_process_steps" USING btree ("_parent_id");
  CREATE UNIQUE INDEX "_services_v_version_process_steps_locales_locale_parent_id_u" ON "_services_v_version_process_steps_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "_services_v_version_fit_right_choice_list_order_idx" ON "_services_v_version_fit_right_choice_list" USING btree ("_order");
  CREATE INDEX "_services_v_version_fit_right_choice_list_parent_id_idx" ON "_services_v_version_fit_right_choice_list" USING btree ("_parent_id");
  CREATE UNIQUE INDEX "_services_v_version_fit_right_choice_list_locales_locale_par" ON "_services_v_version_fit_right_choice_list_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "_services_v_version_why_us_items_order_idx" ON "_services_v_version_why_us_items" USING btree ("_order");
  CREATE INDEX "_services_v_version_why_us_items_parent_id_idx" ON "_services_v_version_why_us_items" USING btree ("_parent_id");
  CREATE UNIQUE INDEX "_services_v_version_why_us_items_locales_locale_parent_id_un" ON "_services_v_version_why_us_items_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "_services_v_version_measurement_list_order_idx" ON "_services_v_version_measurement_list" USING btree ("_order");
  CREATE INDEX "_services_v_version_measurement_list_parent_id_idx" ON "_services_v_version_measurement_list" USING btree ("_parent_id");
  CREATE UNIQUE INDEX "_services_v_version_measurement_list_locales_locale_parent_i" ON "_services_v_version_measurement_list_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "_services_v_version_team_extension_list_order_idx" ON "_services_v_version_team_extension_list" USING btree ("_order");
  CREATE INDEX "_services_v_version_team_extension_list_parent_id_idx" ON "_services_v_version_team_extension_list" USING btree ("_parent_id");
  CREATE UNIQUE INDEX "_services_v_version_team_extension_list_locales_locale_paren" ON "_services_v_version_team_extension_list_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "_services_v_version_faq_items_order_idx" ON "_services_v_version_faq_items" USING btree ("_order");
  CREATE INDEX "_services_v_version_faq_items_parent_id_idx" ON "_services_v_version_faq_items" USING btree ("_parent_id");
  CREATE UNIQUE INDEX "_services_v_version_faq_items_locales_locale_parent_id_uniqu" ON "_services_v_version_faq_items_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "_services_v_parent_idx" ON "_services_v" USING btree ("parent_id");
  CREATE INDEX "_services_v_version_version_image_idx" ON "_services_v" USING btree ("version_image_id");
  CREATE INDEX "_services_v_version_meta_version_meta_image_idx" ON "_services_v" USING btree ("version_meta_image_id");
  CREATE INDEX "_services_v_version_version_updated_at_idx" ON "_services_v" USING btree ("version_updated_at");
  CREATE INDEX "_services_v_version_version_created_at_idx" ON "_services_v" USING btree ("version_created_at");
  CREATE INDEX "_services_v_version_version__status_idx" ON "_services_v" USING btree ("version__status");
  CREATE INDEX "_services_v_created_at_idx" ON "_services_v" USING btree ("created_at");
  CREATE INDEX "_services_v_updated_at_idx" ON "_services_v" USING btree ("updated_at");
  CREATE INDEX "_services_v_snapshot_idx" ON "_services_v" USING btree ("snapshot");
  CREATE INDEX "_services_v_published_locale_idx" ON "_services_v" USING btree ("published_locale");
  CREATE INDEX "_services_v_latest_idx" ON "_services_v" USING btree ("latest");
  CREATE INDEX "_services_v_autosave_idx" ON "_services_v" USING btree ("autosave");
  CREATE INDEX "_services_v_version_version_slug_idx" ON "_services_v_locales" USING btree ("version_slug","_locale");
  CREATE UNIQUE INDEX "_services_v_locales_locale_parent_id_unique" ON "_services_v_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "services__status_idx" ON "services" USING btree ("_status");`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "_services_v_version_hero_highlights" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "_services_v_version_hero_highlights_locales" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "_services_v_version_includes_items" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "_services_v_version_includes_items_locales" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "_services_v_version_priorities_list" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "_services_v_version_priorities_list_locales" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "_services_v_version_process_steps" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "_services_v_version_process_steps_locales" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "_services_v_version_fit_right_choice_list" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "_services_v_version_fit_right_choice_list_locales" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "_services_v_version_why_us_items" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "_services_v_version_why_us_items_locales" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "_services_v_version_measurement_list" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "_services_v_version_measurement_list_locales" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "_services_v_version_team_extension_list" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "_services_v_version_team_extension_list_locales" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "_services_v_version_faq_items" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "_services_v_version_faq_items_locales" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "_services_v" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "_services_v_locales" DISABLE ROW LEVEL SECURITY;
  DROP TABLE "_services_v_version_hero_highlights" CASCADE;
  DROP TABLE "_services_v_version_hero_highlights_locales" CASCADE;
  DROP TABLE "_services_v_version_includes_items" CASCADE;
  DROP TABLE "_services_v_version_includes_items_locales" CASCADE;
  DROP TABLE "_services_v_version_priorities_list" CASCADE;
  DROP TABLE "_services_v_version_priorities_list_locales" CASCADE;
  DROP TABLE "_services_v_version_process_steps" CASCADE;
  DROP TABLE "_services_v_version_process_steps_locales" CASCADE;
  DROP TABLE "_services_v_version_fit_right_choice_list" CASCADE;
  DROP TABLE "_services_v_version_fit_right_choice_list_locales" CASCADE;
  DROP TABLE "_services_v_version_why_us_items" CASCADE;
  DROP TABLE "_services_v_version_why_us_items_locales" CASCADE;
  DROP TABLE "_services_v_version_measurement_list" CASCADE;
  DROP TABLE "_services_v_version_measurement_list_locales" CASCADE;
  DROP TABLE "_services_v_version_team_extension_list" CASCADE;
  DROP TABLE "_services_v_version_team_extension_list_locales" CASCADE;
  DROP TABLE "_services_v_version_faq_items" CASCADE;
  DROP TABLE "_services_v_version_faq_items_locales" CASCADE;
  DROP TABLE "_services_v" CASCADE;
  DROP TABLE "_services_v_locales" CASCADE;
  DROP INDEX "services__status_idx";
  ALTER TABLE "services_hero_highlights_locales" ALTER COLUMN "text" SET NOT NULL;
  ALTER TABLE "services_includes_items_locales" ALTER COLUMN "title" SET NOT NULL;
  ALTER TABLE "services_priorities_list_locales" ALTER COLUMN "text" SET NOT NULL;
  ALTER TABLE "services_process_steps_locales" ALTER COLUMN "title" SET NOT NULL;
  ALTER TABLE "services_fit_right_choice_list_locales" ALTER COLUMN "text" SET NOT NULL;
  ALTER TABLE "services_why_us_items_locales" ALTER COLUMN "title" SET NOT NULL;
  ALTER TABLE "services_measurement_list_locales" ALTER COLUMN "text" SET NOT NULL;
  ALTER TABLE "services_team_extension_list_locales" ALTER COLUMN "text" SET NOT NULL;
  ALTER TABLE "services_faq_items_locales" ALTER COLUMN "question" SET NOT NULL;
  ALTER TABLE "services_faq_items_locales" ALTER COLUMN "answer" SET NOT NULL;
  ALTER TABLE "services_locales" ALTER COLUMN "name" SET NOT NULL;
  ALTER TABLE "services_locales" ALTER COLUMN "slug" SET NOT NULL;
  ALTER TABLE "services" DROP COLUMN "_status";
  DROP TYPE "public"."enum_services_status";
  DROP TYPE "public"."enum__services_v_version_status";
  DROP TYPE "public"."enum__services_v_published_locale";`)
}

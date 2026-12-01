import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "payload_mcp_api_keys" ADD COLUMN "services_update" boolean DEFAULT false;
  ALTER TABLE "payload_mcp_api_keys" ADD COLUMN "home_page_update" boolean DEFAULT false;
  ALTER TABLE "payload_mcp_api_keys" ADD COLUMN "about_page_update" boolean DEFAULT false;
  ALTER TABLE "payload_mcp_api_keys" ADD COLUMN "blog_update" boolean DEFAULT false;
  ALTER TABLE "payload_mcp_api_keys" ADD COLUMN "case_studies_update" boolean DEFAULT false;
  ALTER TABLE "payload_mcp_api_keys" ADD COLUMN "solutions_update" boolean DEFAULT false;
  ALTER TABLE "payload_mcp_api_keys" ADD COLUMN "industries_update" boolean DEFAULT false;
  ALTER TABLE "payload_mcp_api_keys" ADD COLUMN "events_update" boolean DEFAULT false;
  ALTER TABLE "payload_mcp_api_keys" ADD COLUMN "job_listings_update" boolean DEFAULT false;
  ALTER TABLE "payload_mcp_api_keys" ADD COLUMN "page_meta_update" boolean DEFAULT false;
  ALTER TABLE "payload_mcp_api_keys" ADD COLUMN "redirects_update" boolean DEFAULT false;
  ALTER TABLE "payload_mcp_api_keys" ADD COLUMN "faqs_find" boolean DEFAULT false;
  ALTER TABLE "payload_mcp_api_keys" ADD COLUMN "faqs_update" boolean DEFAULT false;
  ALTER TABLE "payload_mcp_api_keys" ADD COLUMN "media_find" boolean DEFAULT false;
  ALTER TABLE "payload_mcp_api_keys" ADD COLUMN "media_update" boolean DEFAULT false;`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "payload_mcp_api_keys" DROP COLUMN "services_update";
  ALTER TABLE "payload_mcp_api_keys" DROP COLUMN "home_page_update";
  ALTER TABLE "payload_mcp_api_keys" DROP COLUMN "about_page_update";
  ALTER TABLE "payload_mcp_api_keys" DROP COLUMN "blog_update";
  ALTER TABLE "payload_mcp_api_keys" DROP COLUMN "case_studies_update";
  ALTER TABLE "payload_mcp_api_keys" DROP COLUMN "solutions_update";
  ALTER TABLE "payload_mcp_api_keys" DROP COLUMN "industries_update";
  ALTER TABLE "payload_mcp_api_keys" DROP COLUMN "events_update";
  ALTER TABLE "payload_mcp_api_keys" DROP COLUMN "job_listings_update";
  ALTER TABLE "payload_mcp_api_keys" DROP COLUMN "page_meta_update";
  ALTER TABLE "payload_mcp_api_keys" DROP COLUMN "redirects_update";
  ALTER TABLE "payload_mcp_api_keys" DROP COLUMN "faqs_find";
  ALTER TABLE "payload_mcp_api_keys" DROP COLUMN "faqs_update";
  ALTER TABLE "payload_mcp_api_keys" DROP COLUMN "media_find";
  ALTER TABLE "payload_mcp_api_keys" DROP COLUMN "media_update";`)
}

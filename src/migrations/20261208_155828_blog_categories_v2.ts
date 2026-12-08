import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

// Replaces the 8 old blog categories with the 7 new ones and retags posts.
// Posts are matched by their EN slug (ids differ between databases); any row
// still holding an old value afterwards is mapped by that old value.
const POST_CATEGORY = sql`(VALUES
  ('chatgpt-business-profile', 'ai-search'),
  ('can-ai-replace-an-seo-agency', 'ai-search'),
  ('seo-for-saas-startups-which-pages-should-you-publish-before-launch', 'industries'),
  ('casino-seo-strategy-how-to-compete-or-conversion-century', 'industries'),
  ('seo-for-e-commerce', 'industries'),
  ('local-seo-for-multiple-locations-what-should-every-location-page-include', 'seo-strategy'),
  ('what-is-an-seo-strategy-10-tips-on-how-to-learn-seo-like-a-professional', 'seo-strategy'),
  ('search-engine-optimization-consultancy-what-you-need-to-look-for-in-an-seo-company', 'seo-strategy'),
  ('seo-and-ppc-principles-how-do-they-work-together', 'seo-strategy'),
  ('how-to-improve-local-seo-the-ultimate-local-seo-guide', 'seo-strategy'),
  ('how-much-does-seo-cost-in-different-countries', 'seo-strategy'),
  ('how-does-search-engine-optimization-work-learn-about-seo-from-the-professionals', 'seo-strategy'),
  ('seo-audit-and-its-effects-on-seo-performance', 'technical-seo'),
  ('what-is-site-migration-and-how-can-an-seo-company-help-you', 'technical-seo'),
  ('technical-seo-checklist-how-to-fix-crawlability-and-speed', 'technical-seo'),
  ('what-is-seo-writing-5-best-practices-for-good-seo-copywriting', 'content-marketing'),
  ('understanding-the-content-marketing-funnel-for-high-seo-results', 'content-marketing'),
  ('how-to-do-keyword-research-analysis-like-an-seo-expert-6-important-facts-on-seo-keyword-research', 'content-marketing'),
  ('best-content-marketing-tools-to-power-your-workflow', 'content-marketing'),
  ('b2b-vs-b2c-content-marketing-5-key-differences', 'content-marketing'),
  ('content-distribution-strategy-how-to-maximize-blog-reach', 'content-marketing'),
  ('modern-seo-content-strategies-how-to-rank-in-2026', 'content-marketing'),
  ('best-seo-tools-for-use-in-2026-based-on-10-years-of-experience-in-the-industry', 'seo-tools-analytics'),
  ('tracking-your-seo-performance', 'seo-tools-analytics'),
  ('why-is-link-building-important-6-tips-for-gaining-relevant-do-follow-links', 'link-building'),
  ('4-effective-link-building-tactics-for-e-commerce-brands-link-building-for-small-ecommerce-sites', 'link-building')
) AS m(slug, category)`

const OLD_TO_NEW = sql`(VALUES
  ('seo-performance', 'seo-strategy'),
  ('seo-consulting', 'seo-strategy'),
  ('content-optimization', 'content-marketing'),
  ('blogging', 'content-marketing'),
  ('keyword-research', 'content-marketing'),
  ('web-development', 'technical-seo'),
  ('checklists', 'technical-seo'),
  ('link-building', 'link-building')
) AS o(old, new)`

const NEW_TO_OLD = sql`(VALUES
  ('seo-strategy', 'seo-performance'),
  ('technical-seo', 'web-development'),
  ('content-marketing', 'content-optimization'),
  ('link-building', 'link-building'),
  ('seo-tools-analytics', 'seo-performance'),
  ('ai-search', 'seo-consulting'),
  ('industries', 'seo-performance')
) AS o(new, old)`

export async function up({ db }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
  ALTER TABLE "blog_categories" ALTER COLUMN "value" SET DATA TYPE text;
  ALTER TABLE "_blog_v_version_categories" ALTER COLUMN "value" SET DATA TYPE text;
  DROP TYPE "public"."enum_blog_categories";
  DROP TYPE "public"."enum__blog_v_version_categories";`)

  // Posts: retag by slug, then add a category to posts that had none.
  await db.execute(sql`
  UPDATE "blog_categories" bc SET "value" = m.category
  FROM "blog_locales" bl, ${POST_CATEGORY}
  WHERE bl."_parent_id" = bc."parent_id" AND bl."_locale" = 'en' AND bl."slug" = m.slug;

  INSERT INTO "blog_categories" ("order", "parent_id", "value")
  SELECT 1, bl."_parent_id", m.category
  FROM "blog_locales" bl JOIN ${POST_CATEGORY} ON bl."slug" = m.slug
  WHERE bl."_locale" = 'en'
    AND NOT EXISTS (SELECT 1 FROM "blog_categories" bc WHERE bc."parent_id" = bl."_parent_id");`)

  // Versions: same mapping through the version's post; the latest version of
  // a post without a category gets one too, so the admin shows it.
  await db.execute(sql`
  UPDATE "_blog_v_version_categories" vc SET "value" = m.category
  FROM "_blog_v" v, "blog_locales" bl, ${POST_CATEGORY}
  WHERE vc."parent_id" = v."id" AND bl."_parent_id" = v."parent_id"
    AND bl."_locale" = 'en' AND bl."slug" = m.slug;

  INSERT INTO "_blog_v_version_categories" ("order", "parent_id", "value")
  SELECT 1, v."id", m.category
  FROM "_blog_v" v
  JOIN "blog_locales" bl ON bl."_parent_id" = v."parent_id" AND bl."_locale" = 'en'
  JOIN ${POST_CATEGORY} ON bl."slug" = m.slug
  WHERE v."latest" = true
    AND NOT EXISTS (SELECT 1 FROM "_blog_v_version_categories" vc WHERE vc."parent_id" = v."id");`)

  // Anything not matched by slug: map by old value.
  await db.execute(sql`
  UPDATE "blog_categories" bc SET "value" = o.new FROM ${OLD_TO_NEW} WHERE bc."value" = o.old;
  UPDATE "_blog_v_version_categories" vc SET "value" = o.new FROM ${OLD_TO_NEW} WHERE vc."value" = o.old;`)

  await db.execute(sql`
  CREATE TYPE "public"."enum_blog_categories" AS ENUM('seo-strategy', 'technical-seo', 'content-marketing', 'link-building', 'seo-tools-analytics', 'ai-search', 'industries');
  CREATE TYPE "public"."enum__blog_v_version_categories" AS ENUM('seo-strategy', 'technical-seo', 'content-marketing', 'link-building', 'seo-tools-analytics', 'ai-search', 'industries');
  ALTER TABLE "blog_categories" ALTER COLUMN "value" SET DATA TYPE "public"."enum_blog_categories" USING "value"::"public"."enum_blog_categories";
  ALTER TABLE "_blog_v_version_categories" ALTER COLUMN "value" SET DATA TYPE "public"."enum__blog_v_version_categories" USING "value"::"public"."enum__blog_v_version_categories";`)
}

export async function down({ db }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
  ALTER TABLE "blog_categories" ALTER COLUMN "value" SET DATA TYPE text;
  ALTER TABLE "_blog_v_version_categories" ALTER COLUMN "value" SET DATA TYPE text;
  DROP TYPE "public"."enum_blog_categories";
  DROP TYPE "public"."enum__blog_v_version_categories";`)

  await db.execute(sql`
  UPDATE "blog_categories" bc SET "value" = o.old FROM ${NEW_TO_OLD} WHERE bc."value" = o.new;
  UPDATE "_blog_v_version_categories" vc SET "value" = o.old FROM ${NEW_TO_OLD} WHERE vc."value" = o.new;`)

  await db.execute(sql`
  CREATE TYPE "public"."enum_blog_categories" AS ENUM('web-development', 'seo-performance', 'content-optimization', 'blogging', 'seo-consulting', 'keyword-research', 'link-building', 'checklists');
  CREATE TYPE "public"."enum__blog_v_version_categories" AS ENUM('web-development', 'seo-performance', 'content-optimization', 'blogging', 'seo-consulting', 'keyword-research', 'link-building', 'checklists');
  ALTER TABLE "blog_categories" ALTER COLUMN "value" SET DATA TYPE "public"."enum_blog_categories" USING "value"::"public"."enum_blog_categories";
  ALTER TABLE "_blog_v_version_categories" ALTER COLUMN "value" SET DATA TYPE "public"."enum__blog_v_version_categories" USING "value"::"public"."enum__blog_v_version_categories";`)
}

import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

// Users' job title and bio become localized (users_locales), and users and
// job listings get an SEO description (job listings also an SEO title).
//
// Hand-edited from the generated migration:
// - The current job titles and bios are copied in as English, and the
//   Bulgarian versions from the proofreading pass (scripts/proofreading) are
//   added, so nothing is lost and the Bulgarian site is translated at once.
// - users.job_title and users.about are left in place (no longer read).
//   Dropping them here would break the running deployment, which still
//   selects them, until the new code is live. A later migration can drop
//   them.

// Bulgarian job titles, keyed by the current (English) title.
const JOB_TITLES_BG: Record<string, string> = {
  'Senior Content Strategist': 'Старши стратег по съдържанието',
  'Senior SEO Specialist': 'Старши SEO специалист',
  'Senior Web Engineer': 'Старши уеб инженер',
  'Senior PR Expert': 'Старши PR експерт',
  'Project Manager': 'Ръководител на проекти',
  'Content creator': 'Автор на съдържание',
  'Senior Content Creator': 'Старши автор на съдържание',
  'SEO Expert': 'SEO експерт',
}

// Bulgarian bios and author-page descriptions, keyed by author slug.
const AUTHORS_BG: Record<string, { about: string; metaDescription: string }> = {
  'maria-trencheva': {
    about:
      'Мария Тренчева има над четири години опит в писането и оптимизирането на съдържание за европейски пазари. Работата с различни клиенти ѝ помага да разбира какво търсят хората и да адаптира текстовете за местната аудитория. В блога на Conversion Century тя пише за SEO копирайтинг, структура на текста и полезно съдържание за клиенти от различни държави.',
    metaDescription:
      'Мария Тренчева пише за SEO копирайтинг, проучване на търсенето и адаптиране на съдържание за европейски пазари.',
  },
  'magdalena-ivanova': {
    about:
      'Магдалена Иванова има над десет години опит в създаването на съдържание за онлайн магазини и компании за професионални услуги. В клиентските проекти изследва как търсенията на потребителите, продуктовата информация и убедителното представяне влияят на резултатите. В блога на Conversion Century споделя как работи по продуктови страници, категории и страници за услуги.',
    metaDescription:
      'Магдалена Иванова споделя опит от оптимизацията на продуктови страници, категории и страници за професионални услуги.',
  },
  'ivet-asenova': {
    about:
      'Ивет Асенова има над четири години опит в създаването на B2B съдържание. Тя използва изкуствен интелект при проучването и подготовката на текстове за сложни продукти, услуги и специализирани теми. В блога на Conversion Century пише за търсенията на бизнес клиентите и за това как AI може да подпомогне редакционната работа, като се запазят точността и качеството на текста.',
    metaDescription:
      'Ивет Асенова пише за B2B съдържание, намеренията на бизнес клиентите и използването на AI при проучване и редактиране.',
  },
  'velislava-mihaylova': {
    about:
      'Велислава Михайлова има над 15 години опит в копирайтинга за различни бизнеси и аудитории. Изследва как качеството на текста влияе върху видимостта в търсачките и как се променя ролята на AI в проучването и писането. В блога на Conversion Century споделя опит от клиентски проекти, с акцент върху оптимизацията на съдържание, редакторските стандарти и работата с AI.',
    metaDescription:
      'Велислава Михайлова споделя опит от над 15 години в копирайтинга и пише за SEO съдържание, редакторски стандарти и работа с AI.',
  },
}

export async function up({ db }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   CREATE TABLE "users_locales" (
  	"job_title" varchar,
  	"about" varchar,
  	"meta_description" varchar,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" integer NOT NULL
  );

  ALTER TABLE "job_listings_locales" ADD COLUMN "meta_title" varchar;
  ALTER TABLE "job_listings_locales" ADD COLUMN "meta_description" varchar;
  ALTER TABLE "users_locales" ADD CONSTRAINT "users_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;
  CREATE UNIQUE INDEX "users_locales_locale_parent_id_unique" ON "users_locales" USING btree ("_locale","_parent_id");

  INSERT INTO "users_locales" ("job_title", "about", "_locale", "_parent_id")
  SELECT "job_title", "about", 'en', "id" FROM "users"
  WHERE "job_title" IS NOT NULL OR "about" IS NOT NULL;`)

  // Bulgarian rows for every user with a known title or an author bio.
  for (const [en, bg] of Object.entries(JOB_TITLES_BG)) {
    await db.execute(sql`
      INSERT INTO "users_locales" ("job_title", "_locale", "_parent_id")
      SELECT ${bg}, 'bg', "id" FROM "users" WHERE trim("job_title") = ${en}
      ON CONFLICT ("_locale", "_parent_id") DO UPDATE SET "job_title" = EXCLUDED."job_title";`)
  }
  for (const [slug, { about, metaDescription }] of Object.entries(AUTHORS_BG)) {
    await db.execute(sql`
      INSERT INTO "users_locales" ("about", "meta_description", "_locale", "_parent_id")
      SELECT ${about}, ${metaDescription}, 'bg', "id" FROM "users" WHERE "slug" = ${slug}
      ON CONFLICT ("_locale", "_parent_id") DO UPDATE
        SET "about" = EXCLUDED."about", "meta_description" = EXCLUDED."meta_description";`)
  }
}

export async function down({ db }: MigrateDownArgs): Promise<void> {
  // users.job_title and users.about were kept by up(); bring them up to date
  // with the English values before dropping the localized table.
  await db.execute(sql`
  UPDATE "users" SET "job_title" = l."job_title", "about" = l."about"
  FROM "users_locales" l WHERE l."_parent_id" = "users"."id" AND l."_locale" = 'en';
  DROP TABLE "users_locales" CASCADE;
  ALTER TABLE "job_listings_locales" DROP COLUMN "meta_title";
  ALTER TABLE "job_listings_locales" DROP COLUMN "meta_description";`)
}

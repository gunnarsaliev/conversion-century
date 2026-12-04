import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   CREATE TABLE "tasks_rels" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"order" integer,
  	"parent_id" integer NOT NULL,
  	"path" varchar NOT NULL,
  	"users_id" integer
  );
  
  ALTER TABLE "tasks" DROP CONSTRAINT "tasks_assignee_id_users_id_fk";
  
  DROP INDEX "tasks_assignee_idx";
  ALTER TABLE "tasks_rels" ADD CONSTRAINT "tasks_rels_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."tasks"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "tasks_rels" ADD CONSTRAINT "tasks_rels_users_fk" FOREIGN KEY ("users_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;
  CREATE INDEX "tasks_rels_order_idx" ON "tasks_rels" USING btree ("order");
  CREATE INDEX "tasks_rels_parent_idx" ON "tasks_rels" USING btree ("parent_id");
  CREATE INDEX "tasks_rels_path_idx" ON "tasks_rels" USING btree ("path");
  CREATE INDEX "tasks_rels_users_id_idx" ON "tasks_rels" USING btree ("users_id");
  -- Keep existing assignments: each task's single assignee becomes its first assignee.
  INSERT INTO "tasks_rels" ("order", "parent_id", "path", "users_id")
    SELECT 1, "id", 'assignees', "assignee_id" FROM "tasks" WHERE "assignee_id" IS NOT NULL;
  ALTER TABLE "tasks" DROP COLUMN "assignee_id";`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   -- Back to one assignee: keep each task's first one.
  ALTER TABLE "tasks" ADD COLUMN "assignee_id" integer;
  UPDATE "tasks" SET "assignee_id" = r."users_id"
    FROM (SELECT DISTINCT ON ("parent_id") "parent_id", "users_id" FROM "tasks_rels"
          WHERE "path" = 'assignees' ORDER BY "parent_id", "order") r
    WHERE r."parent_id" = "tasks"."id";
  ALTER TABLE "tasks" ALTER COLUMN "assignee_id" SET NOT NULL;
  ALTER TABLE "tasks_rels" DISABLE ROW LEVEL SECURITY;
  DROP TABLE "tasks_rels" CASCADE;
  ALTER TABLE "tasks" ADD CONSTRAINT "tasks_assignee_id_users_id_fk" FOREIGN KEY ("assignee_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;
  CREATE INDEX "tasks_assignee_idx" ON "tasks" USING btree ("assignee_id");`)
}

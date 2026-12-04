import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   CREATE TABLE "task_comments_reactions" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"emoji" varchar NOT NULL,
  	"user_id" integer NOT NULL
  );
  
  CREATE TABLE "task_comments" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"task_id" integer NOT NULL,
  	"author_id" integer NOT NULL,
  	"body" varchar NOT NULL,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "task_comments_id" integer;
  ALTER TABLE "task_comments_reactions" ADD CONSTRAINT "task_comments_reactions_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "task_comments_reactions" ADD CONSTRAINT "task_comments_reactions_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."task_comments"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "task_comments" ADD CONSTRAINT "task_comments_task_id_tasks_id_fk" FOREIGN KEY ("task_id") REFERENCES "public"."tasks"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "task_comments" ADD CONSTRAINT "task_comments_author_id_users_id_fk" FOREIGN KEY ("author_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;
  CREATE INDEX "task_comments_reactions_order_idx" ON "task_comments_reactions" USING btree ("_order");
  CREATE INDEX "task_comments_reactions_parent_id_idx" ON "task_comments_reactions" USING btree ("_parent_id");
  CREATE INDEX "task_comments_reactions_user_idx" ON "task_comments_reactions" USING btree ("user_id");
  CREATE INDEX "task_comments_task_idx" ON "task_comments" USING btree ("task_id");
  CREATE INDEX "task_comments_author_idx" ON "task_comments" USING btree ("author_id");
  CREATE INDEX "task_comments_updated_at_idx" ON "task_comments" USING btree ("updated_at");
  CREATE INDEX "task_comments_created_at_idx" ON "task_comments" USING btree ("created_at");
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_task_comments_fk" FOREIGN KEY ("task_comments_id") REFERENCES "public"."task_comments"("id") ON DELETE cascade ON UPDATE no action;
  CREATE INDEX "payload_locked_documents_rels_task_comments_id_idx" ON "payload_locked_documents_rels" USING btree ("task_comments_id");`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "task_comments_reactions" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "task_comments" DISABLE ROW LEVEL SECURITY;
  DROP TABLE "task_comments_reactions" CASCADE;
  DROP TABLE "task_comments" CASCADE;
  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT "payload_locked_documents_rels_task_comments_fk";
  
  DROP INDEX "payload_locked_documents_rels_task_comments_id_idx";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN "task_comments_id";`)
}

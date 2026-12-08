import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

import { backfillVersions } from './helpers/backfillVersions'

// 20261208_145930_services_drafts turned on drafts for services but left
// `_services_v` empty, so every service vanished from the admin list. This
// gives each existing service one published version (see backfillVersions).

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await backfillVersions({ collection: 'services', db, payload, req })
}

export async function down({ db }: MigrateDownArgs): Promise<void> {
  // Only the version history goes; the services themselves are untouched.
  await db.execute(sql`DELETE FROM "_services_v"`)
}

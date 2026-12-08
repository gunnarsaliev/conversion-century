import type { Payload, PayloadRequest } from 'payload'
import { sql, type MigrateUpArgs } from '@payloadcms/db-postgres'

// Turning on drafts for an existing collection leaves its versions table
// empty. With drafts on, the admin list reads the latest version, so every
// doc vanishes from it. This gives each doc without a version one published
// version, built from the doc in all locales — the same shape Payload's own
// saveVersion stores. It goes through the DB adapter directly, so no
// collection hooks (cache revalidation) run. Safe to re-run.
export async function backfillVersions({
  collection,
  db,
  payload,
  req,
}: {
  collection: 'services' | 'solutions'
  db: MigrateUpArgs['db']
  payload: Payload
  req: PayloadRequest
}) {
  const { rows } = await db.execute(
    sql`SELECT DISTINCT "parent_id" FROM ${sql.identifier(`_${collection}_v`)}`,
  )
  const versioned = new Set(rows.map((row) => Number(row.parent_id)))

  const { docs } = await payload.find({
    collection,
    locale: 'all',
    depth: 0,
    draft: false,
    pagination: false,
    overrideAccess: true,
    req,
  })

  for (const doc of docs) {
    if (versioned.has(Number(doc.id))) continue
    await payload.db.createVersion({
      collectionSlug: collection,
      parent: doc.id,
      versionData: { ...doc, _status: 'published' },
      autosave: false,
      createdAt: doc.createdAt,
      updatedAt: doc.updatedAt,
      req,
      returning: false,
    })
  }
}

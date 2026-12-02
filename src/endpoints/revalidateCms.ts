import { revalidateTag } from 'next/cache'
import type { Endpoint } from 'payload'

import { CMS_COLLECTIONS, type CmsCollection } from '../lib/cms/cache'
import { isAuthorized } from './backupToR2'

// POST /api/revalidate-cms {"tags": ["services", …]} — expires the cached
// public pages for those collections, like an admin save does.
//
// For saves made where revalidateTag can't run: the MCP server
// (/api/mcp) streams its response, so its tools, and the collection hooks
// they trigger, finish after the request is over, and Next.js drops a
// revalidateTag called then. src/lib/cms/revalidate.ts calls this endpoint
// instead, which runs in a request of its own.
//
// Server-to-server only: `Authorization: Bearer <CRON_SECRET>`.
export const revalidateCms: Endpoint = {
  path: '/revalidate-cms',
  method: 'post',
  handler: async (req) => {
    if (!isAuthorized(req.headers.get('authorization'))) {
      return Response.json({ error: 'Unauthorized' }, { status: 401 })
    }
    const body = (await req.json?.().catch(() => null)) as { tags?: unknown } | null
    const known = new Set<string>(CMS_COLLECTIONS)
    const tags = Array.isArray(body?.tags)
      ? body.tags.filter((tag): tag is CmsCollection => typeof tag === 'string' && known.has(tag))
      : []
    if (tags.length === 0) {
      return Response.json({ error: 'No known tags.' }, { status: 400 })
    }
    for (const tag of tags) revalidateTag(tag, 'max')
    return Response.json({ revalidated: tags })
  },
}

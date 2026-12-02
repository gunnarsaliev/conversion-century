import { revalidateTag } from "next/cache";
import type {
  CollectionAfterChangeHook,
  CollectionAfterDeleteHook,
  CollectionConfig,
  PayloadRequest,
} from "payload";

import type { CmsCollection } from "./cache";

// Expires the cached public pages that read `tag` (see cmsCache). The
// 'max' profile serves the stale page while the fresh one renders in the
// background, so visitors never wait on Payload.
async function expire(tag: CmsCollection, req: PayloadRequest) {
  // The MCP server streams its response, so this hook runs after the request
  // is over, where Next.js silently drops revalidateTag. Ask the app to do it
  // in a request of its own (src/endpoints/revalidateCms.ts).
  if (req.payloadAPI === "MCP") {
    await expireOverHttp(tag, req);
    return;
  }
  try {
    revalidateTag(tag, "max");
  } catch {
    // Outside a Next.js server (seed/migrate scripts run through
    // scripts/payload-esm.mjs) there is no cache to expire.
  }
}

async function expireOverHttp(tag: CmsCollection, req: PayloadRequest) {
  const secret = process.env.CRON_SECRET;
  const origin = req.url ? new URL(req.url).origin : undefined;
  if (!secret || !origin) {
    req.payload.logger.warn(`[cms] can't expire "${tag}": CRON_SECRET or request URL missing`);
    return;
  }
  try {
    const response = await fetch(`${origin}/api/revalidate-cms`, {
      method: "POST",
      headers: { Authorization: `Bearer ${secret}`, "Content-Type": "application/json" },
      body: JSON.stringify({ tags: [tag] }),
    });
    if (!response.ok) throw new Error(`status ${response.status}`);
  } catch (error) {
    req.payload.logger.warn(`[cms] expiring "${tag}" failed: ${String(error)}`);
  }
}

// The admin panel's autosave and "Save draft" send `?draft=true` and only write
// a new version, leaving the published row alone, so public pages can't have
// changed. Publishing sends `_status: 'published'` and unpublishing doesn't
// send `?draft=true`, so both still expire the cache.
function isDraftOnlySave(doc: { _status?: unknown }, req: PayloadRequest) {
  return doc._status === "draft" && String(req.query?.draft) === "true";
}

// Fields that are always bookkeeping, never page content.
const ALWAYS_PRIVATE = ["updatedAt", "createdAt"];

// True when an update changed only fields the public site never shows.
function onlyPrivateChanges(
  doc: Record<string, unknown>,
  previousDoc: Record<string, unknown> | undefined,
  privateFields: Set<string>,
) {
  if (!previousDoc || privateFields.size === 0) return false;
  const keys = new Set([...Object.keys(doc), ...Object.keys(previousDoc)]);
  for (const key of keys) {
    if (privateFields.has(key)) continue;
    if (JSON.stringify(doc[key]) !== JSON.stringify(previousDoc[key])) return false;
  }
  return true;
}

export type CmsRevalidationOptions = {
  // Fields the public site never reads (CRM data, auth state, dashboard
  // preferences). An update that changes only these leaves the cache alone,
  // so dashboard work doesn't re-render every public page. Any other field,
  // including ones added later, still expires the cache.
  privateFields?: string[];
  // A new doc can't be on a page until another doc links to it, and saving
  // that doc expires its own tag (e.g. a Media upload).
  skipCreate?: boolean;
};

// Adds the hooks to a collection the public site reads, keeping any hooks
// it already has.
export function withCmsRevalidation(
  collection: CollectionConfig,
  { privateFields = [], skipCreate = false }: CmsRevalidationOptions = {},
): CollectionConfig {
  const tag = collection.slug as CmsCollection;
  const ignored = new Set([...ALWAYS_PRIVATE, ...privateFields]);
  const afterChange: CollectionAfterChangeHook = async ({
    doc,
    previousDoc,
    operation,
    context,
    req,
  }) => {
    if (context.disableRevalidate || isDraftOnlySave(doc, req)) return doc;
    if (operation === "create" && skipCreate) return doc;
    if (operation === "update" && onlyPrivateChanges(doc, previousDoc, ignored)) return doc;
    await expire(tag, req);
    return doc;
  };
  const afterDelete: CollectionAfterDeleteHook = async ({ doc, context, req }) => {
    if (!context.disableRevalidate) await expire(tag, req);
    return doc;
  };
  return {
    ...collection,
    hooks: {
      ...collection.hooks,
      afterChange: [...(collection.hooks?.afterChange ?? []), afterChange],
      afterDelete: [...(collection.hooks?.afterDelete ?? []), afterDelete],
    },
  };
}

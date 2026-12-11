// Bulk changes from the dashboard tables (Server Actions in the actions.ts of
// clients, offers, team, pricelist and seo/redirects).

type RecordId = string | number;

// `failedIds`: records that were left unchanged; the others were saved.
type BulkResult = { success: true; failedIds: RecordId[] } | { success: false; error: string };

// A few at a time, so a large selection doesn't use up the database pool.
const BATCH_SIZE = 5;

// Runs `change` for every record on its own, so one that's refused (e.g. a
// client that still has offers) doesn't undo the rest. Returns the ids that
// failed.
async function runBulk(ids: number[], change: (id: number) => Promise<unknown>): Promise<number[]> {
  const failedIds: number[] = [];
  for (let start = 0; start < ids.length; start += BATCH_SIZE) {
    const batch = ids.slice(start, start + BATCH_SIZE);
    const results = await Promise.allSettled(batch.map(change));
    results.forEach((result, index) => {
      if (result.status === "rejected") failedIds.push(batch[index]);
    });
  }
  return failedIds;
}

export { runBulk };
export type { BulkResult, RecordId };

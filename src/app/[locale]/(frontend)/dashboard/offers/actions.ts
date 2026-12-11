"use server";

import { revalidatePath } from "next/cache";
import { headers as getHeaders } from "next/headers";
import { getPayload } from "payload";
import config from "@payload-config";
import { z } from "zod";

import { type BulkResult, type RecordId, runBulk } from "@/lib/bulk";
import { getDashboardTranslations } from "@/lib/dashboard-locale";
import type { OfferFormValues } from "@/lib/offer-form";
import { saveOfferAs, type OfferSaveResult } from "@/lib/offer-save";
import { isOfferStatus, OFFER_STATUSES, type OfferStatus } from "@/lib/offer-status";
import { isAdmin } from "@/lib/roles";

// ---------------------------------------------------------------------------
// Offer create / update (Server Actions)
// ---------------------------------------------------------------------------
//
// Saved as the signed-in user through src/lib/offer-save.ts, which validates
// the input and applies the Offers collection's access rules (admins only).

async function signedInUser() {
  const payload = await getPayload({ config });
  const { user } = await payload.auth({ headers: await getHeaders() });
  // Only team members (not MCP API keys, which Payload's types also allow).
  return user?.collection === "users" ? user : null;
}

async function createOffer(input: OfferFormValues): Promise<OfferSaveResult> {
  return saveOfferAs(await signedInUser(), input);
}

async function updateOffer(id: number, input: OfferFormValues): Promise<OfferSaveResult> {
  return saveOfferAs(await signedInUser(), input, id);
}

// Status only (the dropdown on the offers table's badges). Marking an offer
// Accepted notifies the team, through the collection's afterChange hook.
async function setOfferStatus(
  id: number,
  status: OfferStatus,
): Promise<{ success: true } | { success: false; error: string }> {
  const t = await getDashboardTranslations("Offers");
  const user = await signedInUser();
  if (!isAdmin(user)) return { success: false, error: t("errors.adminOnly") };
  if (!isOfferStatus(status)) return { success: false, error: t("errors.status") };

  try {
    const payload = await getPayload({ config });
    await payload.update({ collection: "offers", id, data: { status }, user, overrideAccess: false });
    revalidatePath("/dashboard/offers");
    return { success: true };
  } catch {
    return { success: false, error: t("errors.status") };
  }
}

// ---------------------------------------------------------------------------
// Bulk edit / delete (the offers table, admins only)
// ---------------------------------------------------------------------------

const idsSchema = z.array(z.coerce.number().int().positive()).min(1);

const day = z.iso.date().transform((value) => new Date(value).toISOString());

// Only the fields that were chosen; null clears one.
const offerChangesSchema = z
  .object({
    status: z.enum(OFFER_STATUSES),
    preparedBy: z.number(),
    date: day,
    validUntil: day,
    fixedPrice: z.number().min(0).nullable(),
    discount: z.number().min(0).max(100).nullable(),
  })
  .partial()
  .refine((changes) => Object.keys(changes).length > 0);

function revalidateOffers(ids: number[]) {
  revalidatePath("/dashboard/offers");
  for (const id of ids) revalidatePath(`/offers/${id}`);
}

// Sets `changes` on every offer and leaves their other fields alone.
async function updateOffers(ids: RecordId[], changes: Record<string, unknown>): Promise<BulkResult> {
  const t = await getDashboardTranslations("Offers");
  const user = await signedInUser();
  if (!isAdmin(user)) return { success: false, error: t("errors.adminOnly") };

  const parsedIds = idsSchema.safeParse(ids);
  const parsed = offerChangesSchema.safeParse(changes);
  if (!parsedIds.success || !parsed.success) return { success: false, error: t("errors.invalid") };

  const payload = await getPayload({ config });
  const failedIds = await runBulk(parsedIds.data, (id) =>
    payload.update({ collection: "offers", id, data: parsed.data, depth: 0, user, overrideAccess: false }),
  );
  revalidateOffers(parsedIds.data);
  return { success: true, failedIds };
}

// Offers that a recurring task repeats for are refused: the task requires its
// offer, so without it the task could no longer be saved or repeat.
async function deleteOffers(ids: RecordId[]): Promise<BulkResult> {
  const t = await getDashboardTranslations("Offers");
  const user = await signedInUser();
  if (!isAdmin(user)) return { success: false, error: t("errors.adminOnly") };

  const parsedIds = idsSchema.safeParse(ids);
  if (!parsedIds.success) return { success: false, error: t("errors.invalid") };

  const payload = await getPayload({ config });
  const { docs: tasks } = await payload.find({
    collection: "tasks",
    where: { "recurrence.offer": { in: parsedIds.data } },
    select: { recurrence: true },
    depth: 0,
    pagination: false,
  });
  const inUse = new Set(
    tasks.flatMap(({ recurrence }) =>
      recurrence?.frequency && recurrence.frequency !== "none" ? [recurrence.offer] : [],
    ),
  );

  const failedIds = await runBulk(parsedIds.data, async (id) => {
    if (inUse.has(id)) throw new Error("Used by a recurring task");
    await payload.delete({ collection: "offers", id, depth: 0, user, overrideAccess: false });
  });
  revalidateOffers(parsedIds.data);
  return { success: true, failedIds };
}

export { createOffer, updateOffer, setOfferStatus, updateOffers, deleteOffers };

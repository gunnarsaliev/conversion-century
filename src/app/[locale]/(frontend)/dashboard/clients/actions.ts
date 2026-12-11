"use server";

import { revalidatePath } from "next/cache";
import { getPayload } from "payload";
import config from "@payload-config";
import { z } from "zod";

import type { Client } from "../../../../../../payload-types";
import { type BulkResult, type RecordId, runBulk } from "@/lib/bulk";
import { getDashboardUser } from "@/lib/dashboard-auth";
import { getDashboardTranslations } from "@/lib/dashboard-locale";
import { clientFormSchema, type ClientFormValues } from "@/lib/client-form-schema";
import { CLIENT_STATUSES, type ClientStatus } from "@/lib/client-status";
import { upsertPrimaryContact } from "@/lib/primary-contact";
import { isAdmin } from "@/lib/roles";

// ---------------------------------------------------------------------------
// Client create / update (Server Actions, Payload local API)
// ---------------------------------------------------------------------------

type ClientFormInput = ClientFormValues;

type ClientFormResult =
  | { success: true; id: string | number }
  | { success: false; error: string };

const toLinks = (links: { url: string }[]) =>
  links.map((link) => ({ url: link.url.trim() })).filter((link) => link.url);

function toClientData(input: ClientFormInput) {
  return {
    companyName: input.companyName,
    email: input.email || null,
    phone: input.phone || null,
    status: input.status,
    notes: input.notes.trim() || null,
    contractDate: input.contractDate
      ? new Date(`${input.contractDate}T00:00:00.000Z`).toISOString()
      : null,
    region: input.region as NonNullable<Client["region"]>,
    services: input.services,
    "Account Manager": input.accountManagers,
    Publisher: input.publishers,
    Copywriter: input.copywriters,
    websiteLinks: toLinks(input.websiteLinks),
    reportUrls: toLinks(input.reportUrls),
    "Link Building Docs": input.linkBuildingDocs || null,
    "Blog Docs": input.blogDocs || null,
  };
}

// Every dashboard path that shows a client record, list and detail.
function revalidateClientPaths(id?: string | number) {
  for (const section of ["clients", "leads", "consultations"]) {
    revalidatePath(`/dashboard/${section}`);
    if (id !== undefined) revalidatePath(`/dashboard/${section}/${id}`);
  }
}

async function createClient(
  input: ClientFormInput,
): Promise<ClientFormResult> {
  const t = await getDashboardTranslations("Clients");

  // Any signed-in team member (proxy.ts only checks that a cookie exists).
  if (!(await getDashboardUser())) {
    return { success: false, error: t("errors.signedOut") };
  }
  const parsed = clientFormSchema(t).safeParse(input);

  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.issues[0]?.message ?? t("errors.invalid"),
    };
  }

  try {
    const payload = await getPayload({ config });

    const client = await payload.create({
      collection: "clients",
      data: toClientData(parsed.data),
    });

    // The form's "Contact name" edits the client's primary contact.
    if (parsed.data.contactName) {
      await upsertPrimaryContact(payload, client, { name: parsed.data.contactName });
    }

    revalidateClientPaths();

    return { success: true, id: client.id };
  } catch {
    return {
      success: false,
      error: t("errors.create"),
    };
  }
}

async function updateClient(
  id: string | number,
  input: ClientFormInput,
): Promise<ClientFormResult> {
  const t = await getDashboardTranslations("Clients");

  // Any signed-in team member (proxy.ts only checks that a cookie exists).
  if (!(await getDashboardUser())) {
    return { success: false, error: t("errors.signedOut") };
  }
  const parsed = clientFormSchema(t).safeParse(input);

  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.issues[0]?.message ?? t("errors.invalid"),
    };
  }

  try {
    const payload = await getPayload({ config });

    const client = await payload.update({
      collection: "clients",
      id,
      data: toClientData(parsed.data),
    });

    // The form's "Contact name" edits the client's primary contact.
    if (parsed.data.contactName) {
      await upsertPrimaryContact(payload, client, { name: parsed.data.contactName });
    }

    revalidateClientPaths(id);

    return { success: true, id: client.id };
  } catch {
    return {
      success: false,
      error: t("errors.update"),
    };
  }
}

// ---------------------------------------------------------------------------
// Bulk edit / delete (the clients, leads and consultations tables)
// ---------------------------------------------------------------------------

const idsSchema = z.array(z.coerce.number().int().positive()).min(1);

// Only the fields that were chosen; null clears one.
const clientChangesSchema = z
  .object({
    status: z.enum(CLIENT_STATUSES),
    contractDate: z.iso.date().nullable(),
    region: z.array(z.string()),
    services: z.array(z.number()),
    accountManagers: z.array(z.number()),
    publishers: z.array(z.number()),
    copywriters: z.array(z.number()),
    notes: z.string().trim().nullable(),
  })
  .partial()
  .refine((changes) => Object.keys(changes).length > 0);

// Sets `changes` on every client and leaves their other fields alone.
async function updateClients(ids: RecordId[], changes: Record<string, unknown>): Promise<BulkResult> {
  const t = await getDashboardTranslations("Clients");

  // Any signed-in team member (proxy.ts only checks that a cookie exists).
  if (!(await getDashboardUser())) {
    return { success: false, error: t("errors.signedOut") };
  }
  const parsedIds = idsSchema.safeParse(ids);
  const parsed = clientChangesSchema.safeParse(changes);
  if (!parsedIds.success || !parsed.success) {
    return { success: false, error: t("errors.invalid") };
  }

  const { accountManagers, publishers, copywriters, contractDate, region, ...rest } = parsed.data;
  const data: Partial<Client> = {
    ...rest,
    ...(contractDate !== undefined && {
      contractDate: contractDate && new Date(`${contractDate}T00:00:00.000Z`).toISOString(),
    }),
    ...(region && { region: region as NonNullable<Client["region"]> }),
    ...(accountManagers && { "Account Manager": accountManagers }),
    ...(publishers && { Publisher: publishers }),
    ...(copywriters && { Copywriter: copywriters }),
  };

  const payload = await getPayload({ config });
  const failedIds = await runBulk(parsedIds.data, (id) =>
    payload.update({ collection: "clients", id, data, depth: 0 }),
  );

  parsedIds.data.forEach((id) => revalidateClientPaths(id));
  return { success: true, failedIds };
}

// Admins only, unlike deleteClient: one click can remove many records.
async function deleteClients(ids: RecordId[]): Promise<BulkResult> {
  const t = await getDashboardTranslations("Clients");

  if (!isAdmin(await getDashboardUser())) {
    return { success: false, error: t("errors.adminOnly") };
  }
  const parsedIds = idsSchema.safeParse(ids);
  if (!parsedIds.success) {
    return { success: false, error: t("errors.invalid") };
  }

  const payload = await getPayload({ config });
  const failedIds = await runBulk(parsedIds.data, (id) => payload.delete({ collection: "clients", id, depth: 0 }));

  revalidateClientPaths();
  return { success: true, failedIds };
}

type DeleteClientResult =
  | { success: true }
  | { success: false; error: string };

async function deleteClient(
  id: string | number,
): Promise<DeleteClientResult> {
  const t = await getDashboardTranslations("Clients");

  // Any signed-in team member (proxy.ts only checks that a cookie exists).
  if (!(await getDashboardUser())) {
    return { success: false, error: t("errors.signedOut") };
  }

  try {
    const payload = await getPayload({ config });

    await payload.delete({
      collection: "clients",
      id,
    });

    revalidateClientPaths();

    return { success: true };
  } catch {
    return {
      success: false,
      error: t("errors.delete"),
    };
  }
}

// ---------------------------------------------------------------------------
// Status-only update (the status dropdown on badges)
// ---------------------------------------------------------------------------

type SetClientStatusResult =
  | { success: true; status: ClientStatus }
  | { success: false; error: string };

async function setClientStatus(
  id: string | number,
  status: ClientStatus,
): Promise<SetClientStatusResult> {
  const t = await getDashboardTranslations("Clients");

  // Any signed-in team member (proxy.ts only checks that a cookie exists).
  if (!(await getDashboardUser())) {
    return { success: false, error: t("errors.signedOut") };
  }

  const parsed = z.enum(CLIENT_STATUSES).safeParse(status);
  if (!parsed.success) {
    return { success: false, error: t("errors.invalid") };
  }

  try {
    const payload = await getPayload({ config });

    await payload.update({
      collection: "clients",
      id,
      data: { status: parsed.data },
    });

    revalidateClientPaths(id);

    return { success: true, status: parsed.data };
  } catch {
    return { success: false, error: t("errors.status") };
  }
}

// ---------------------------------------------------------------------------
// Checklist progress status toggle
// ---------------------------------------------------------------------------

type UpdateChecklistProgressResult =
  | { success: true; status: "not-started" | "done" }
  | { success: false; error: string };

async function setChecklistProgressDone(
  progressId: string | number,
  clientId: string | number,
  done: boolean,
): Promise<UpdateChecklistProgressResult> {
  const status = done ? "done" : "not-started";

  const t = await getDashboardTranslations("Clients");

  // Any signed-in team member (proxy.ts only checks that a cookie exists).
  if (!(await getDashboardUser())) {
    return { success: false, error: t("errors.signedOut") };
  }

  try {
    const payload = await getPayload({ config });

    await payload.update({
      collection: "client-checklist-progress",
      id: progressId,
      data: {
        status,
        completedAt: done ? new Date().toISOString() : null,
      },
    });

    revalidatePath(`/dashboard/clients/${clientId}`);

    return { success: true, status };
  } catch {
    return {
      success: false,
      error: t("errors.checklist"),
    };
  }
}

export {
  createClient,
  updateClient,
  deleteClient,
  updateClients,
  deleteClients,
  setClientStatus,
  setChecklistProgressDone,
};

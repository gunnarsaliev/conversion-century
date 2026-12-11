"use server";

import { revalidatePath } from "next/cache";
import { getPayload, ValidationError } from "payload";
import config from "@payload-config";
import { z } from "zod";

import { type BulkResult, type RecordId, runBulk } from "@/lib/bulk";
import { getDashboardUser } from "@/lib/dashboard-auth";
import { fromDateInputValue } from "@/lib/celebrations";
import { getDashboardTranslations } from "@/lib/dashboard-locale";
import { MEDIA_UPLOAD_MAX_BYTES } from "@/lib/media-upload";
import { createProfileImage } from "@/lib/profile-image";
import { isAdmin } from "@/lib/roles";
import {
  MEMBER_LOCALES,
  MEMBER_ROLES,
  MEMBER_STATUSES,
  teamMemberFormSchema,
  type TeamMemberFormValues,
} from "@/lib/team-member-form";

// ---------------------------------------------------------------------------
// Team member update / delete (Server Actions, Payload local API)
// ---------------------------------------------------------------------------
//
// No create action here — creating a user means setting a password, which
// this dashboard doesn't collect; new team members are added via /admin.

type TeamMemberFormResult =
  | { success: true; id: string | number }
  | { success: false; error: string };

// `avatar`: a new photo, null to remove it, undefined to leave it alone.
async function updateTeamMember(
  id: number,
  input: TeamMemberFormValues,
  avatar?: File | null,
): Promise<TeamMemberFormResult> {
  const t = await getDashboardTranslations("Team");

  // Role changes go through here, so only admins (as on Users' own access).
  const admin = await getDashboardUser();
  if (admin?.collection !== "users" || !isAdmin(admin)) {
    return { success: false, error: t("errors.adminOnly") };
  }

  const parsedId = z.number().int().positive().safeParse(id);
  const parsed = teamMemberFormSchema(t).safeParse(input);

  if (!parsedId.success || !parsed.success) {
    return {
      success: false,
      error: parsed.error?.issues[0]?.message ?? t("errors.invalid"),
    };
  }

  const { firstName, lastName, email, role, status, slug, birthday, workBirthday, content } = parsed.data;

  // As in the bulk edit: nobody locks themselves out of the dashboard.
  if (id === admin.id && (role !== admin.role || status !== admin.status)) {
    return { success: false, error: t("table.editFailedHint") };
  }

  if (avatar && (!avatar.type.startsWith("image/") || avatar.size === 0 || avatar.size > MEDIA_UPLOAD_MAX_BYTES)) {
    return { success: false, error: t("errors.photo") };
  }

  const payload = await getPayload({ config });
  // A photo that was uploaded but isn't on the profile yet.
  let unusedImageId: number | undefined;

  try {
    if (avatar) unusedImageId = await createProfileImage(payload, avatar);
    const profileImage = unusedImageId ?? null;

    // One save per language; the first also writes everything else.
    for (const locale of MEMBER_LOCALES) {
      const { jobTitle, about, metaDescription } = content[locale];
      await payload.update({
        collection: "users",
        id,
        locale,
        data: {
          jobTitle: jobTitle || null,
          about: about || null,
          meta: { description: metaDescription || null },
          ...(locale === "en" && {
            firstName,
            lastName,
            email,
            role,
            status,
            slug,
            birthday: fromDateInputValue(birthday),
            workBirthday: fromDateInputValue(workBirthday),
            ...(avatar !== undefined && { profileImage }),
          }),
        },
        depth: 0,
        user: admin,
        overrideAccess: false,
      });
      unusedImageId = undefined;
    }

    revalidatePath("/dashboard/team");
    revalidatePath(`/dashboard/team/${id}`);

    return { success: true, id };
  } catch (error) {
    const paths = error instanceof ValidationError ? error.data.errors.map(({ path }) => path) : [];
    const key = paths.includes("email") ? "emailTaken" : paths.includes("slug") ? "slugTaken" : "update";
    if (unusedImageId) {
      await payload.delete({ collection: "media", id: unusedImageId }).catch(() => null);
    }
    return { success: false, error: t(`errors.${key}`) };
  }
}

type DeleteTeamMemberResult =
  | { success: true }
  | { success: false; error: string };

async function deleteTeamMember(
  id: string | number,
): Promise<DeleteTeamMemberResult> {
  const t = await getDashboardTranslations("Team");

  if (!isAdmin(await getDashboardUser())) {
    return { success: false, error: t("errors.adminOnly") };
  }

  try {
    const payload = await getPayload({ config });

    await payload.delete({
      collection: "users",
      id,
    });

    revalidatePath("/dashboard/team");

    return { success: true };
  } catch {
    return {
      success: false,
      error: t("errors.delete"),
    };
  }
}

// ---------------------------------------------------------------------------
// Bulk edit / delete (the team table, admins only)
// ---------------------------------------------------------------------------
//
// Your own account is always refused, so selecting everyone can't lock you
// out of the dashboard.

const idsSchema = z.array(z.coerce.number().int().positive()).min(1);

// Only the fields that were chosen.
const memberChangesSchema = z
  .object({
    role: z.enum(MEMBER_ROLES),
    status: z.enum(MEMBER_STATUSES),
  })
  .partial()
  .refine((changes) => Object.keys(changes).length > 0);

function revalidateTeam(ids: number[]) {
  revalidatePath("/dashboard/team");
  for (const id of ids) revalidatePath(`/dashboard/team/${id}`);
}

async function updateTeamMembers(ids: RecordId[], changes: Record<string, unknown>): Promise<BulkResult> {
  const t = await getDashboardTranslations("Team");
  const user = await getDashboardUser();
  if (!isAdmin(user)) return { success: false, error: t("errors.adminOnly") };

  const parsedIds = idsSchema.safeParse(ids);
  const parsed = memberChangesSchema.safeParse(changes);
  if (!parsedIds.success || !parsed.success) return { success: false, error: t("errors.invalid") };

  const payload = await getPayload({ config });
  const failedIds = await runBulk(parsedIds.data, async (id) => {
    if (id === user.id) throw new Error("Own account");
    await payload.update({ collection: "users", id, data: parsed.data, depth: 0, user, overrideAccess: false });
  });
  revalidateTeam(parsedIds.data);
  return { success: true, failedIds };
}

// Someone who commented on a task is refused by the database, because a
// comment must keep its author.
async function deleteTeamMembers(ids: RecordId[]): Promise<BulkResult> {
  const t = await getDashboardTranslations("Team");
  const user = await getDashboardUser();
  if (!isAdmin(user)) return { success: false, error: t("errors.adminOnly") };

  const parsedIds = idsSchema.safeParse(ids);
  if (!parsedIds.success) return { success: false, error: t("errors.invalid") };

  const payload = await getPayload({ config });
  const failedIds = await runBulk(parsedIds.data, async (id) => {
    if (id === user.id) throw new Error("Own account");
    await payload.delete({ collection: "users", id, depth: 0, user, overrideAccess: false });
  });
  revalidateTeam(parsedIds.data);
  return { success: true, failedIds };
}

export { updateTeamMember, deleteTeamMember, updateTeamMembers, deleteTeamMembers };

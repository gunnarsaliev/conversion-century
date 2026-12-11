import { z } from "zod";

import { DATE_INPUT_PATTERN } from "@/lib/celebrations";

// ---------------------------------------------------------------------------
// Team member form — shared by the edit drawer and its updateTeamMember action
// ---------------------------------------------------------------------------

export const MEMBER_LOCALES = ["en", "bg"] as const;
export const MEMBER_ROLES = ["admin", "editor", "user"] as const;
export const MEMBER_STATUSES = ["active", "on-leave", "inactive"] as const;

export const teamMemberFormSchema = (t: (key: string) => string) => {
  // "YYYY-MM-DD" from <input type="date">; "" clears the date.
  const date = z.string().refine((value) => value === "" || DATE_INPUT_PATTERN.test(value), t("errors.date"));
  // Shown on the public site, so it can differ per language.
  const content = z.object({
    jobTitle: z.string().trim().max(200, t("errors.invalid")),
    about: z.string().trim().max(5000, t("errors.about")),
    metaDescription: z.string().trim().max(500, t("errors.invalid")),
  });

  return z.object({
    firstName: z.string().trim().min(1, t("errors.firstName")),
    lastName: z.string().trim().min(1, t("errors.lastName")),
    email: z.string().trim().pipe(z.email(t("errors.email"))),
    role: z.enum(MEMBER_ROLES),
    status: z.enum(MEMBER_STATUSES),
    // The end of the author page's URL; "" generates it from the name.
    slug: z.string().trim().max(200, t("errors.invalid")),
    birthday: date,
    workBirthday: date,
    content: z.object({ en: content, bg: content }),
  });
};

export type TeamMemberFormValues = z.infer<ReturnType<typeof teamMemberFormSchema>>;

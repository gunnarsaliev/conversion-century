import { Suspense } from "react";
import { getPayload } from "payload";
import config from "@payload-config";

import { TeamTable, type TeamTableItem } from "@/components/dashboard/team-table";
import { getPathname } from "@/i18n/navigation";
import { toDateInputValue } from "@/lib/celebrations";
import { clientSection } from "@/lib/client-status";
import { requireDashboardUser } from "@/lib/dashboard-auth";
import { getDashboardLocale } from "@/lib/dashboard-locale";
import { isAdmin, isAdminOrEditor } from "@/lib/roles";
import { getTeamActivity } from "@/lib/team-activity";

// One language of a localized field read with `locale: "all"`.
const textIn = (value: unknown, language: "en" | "bg") =>
  value && typeof value === "object" ? String((value as Record<string, unknown>)[language] ?? "") : "";

// A Suspense boundary here rather than a loading.tsx, which would also show
// the table skeleton while /dashboard/team/[id] loads.
export default function TeamPage() {
  return (
    <Suspense fallback={<TeamTable members={[]} isLoading />}>
      <Team />
    </Suspense>
  );
}

async function Team() {
  const currentUser = await requireDashboardUser();
  const canManage = isAdmin(currentUser);
  const locale = await getDashboardLocale();
  const payload = await getPayload({ config });
  const [users, clients, activityOf, translations] = await Promise.all([
    payload.find({
      collection: "users",
      // Inactive members are hidden from the team list.
      where: { status: { not_equals: "inactive" } },
      locale,
      depth: 1,
      // All of them: the table searches, filters and counts client-side.
      pagination: false,
    }),
    payload.find({
      collection: "clients",
      depth: 1,
      pagination: false,
    }),
    getTeamActivity(locale),
    // Both languages as saved, for the edit form: `users` above shows the
    // English text where there's no Bulgarian one.
    canManage
      ? payload.find({
          collection: "users",
          locale: "all",
          depth: 0,
          pagination: false,
          select: { jobTitle: true, about: true, meta: true },
        })
      : null,
  ]);
  const translationsById = new Map(translations?.docs.map((doc) => [doc.id, doc]));

  // Group clients by user id for each relationship, so each team member's
  // quick view can show which clients they manage / publish for / write
  // for without a separate query per member.
  const clientAvatar = (client: (typeof clients.docs)[number]) => ({
    id: client.id,
    companyName: client.companyName,
    href: `/dashboard/${clientSection(client.status)}/${client.id}`,
    logoUrl:
      client.logo && typeof client.logo === "object"
        ? client.logo.url
        : null,
  });

  const addToGroup = (
    map: Map<string | number, ReturnType<typeof clientAvatar>[]>,
    userIds: (number | { id: number })[] | null | undefined,
    client: (typeof clients.docs)[number],
  ) => {
    for (const entry of userIds ?? []) {
      const userId = typeof entry === "object" ? entry.id : entry;
      const existing = map.get(userId) ?? [];
      existing.push(clientAvatar(client));
      map.set(userId, existing);
    }
  };

  const managedByUser = new Map<string | number, ReturnType<typeof clientAvatar>[]>();
  const publishedByUser = new Map<string | number, ReturnType<typeof clientAvatar>[]>();
  const copywrittenByUser = new Map<string | number, ReturnType<typeof clientAvatar>[]>();

  for (const client of clients.docs) {
    addToGroup(managedByUser, client["Account Manager"], client);
    addToGroup(publishedByUser, client["Publisher"], client);
    addToGroup(copywrittenByUser, client["Copywriter"], client);
  }

  const members: TeamTableItem[] = users.docs.map((user) => {
    const managedClients = managedByUser.get(user.id) ?? [];
    const publishingFor = publishedByUser.get(user.id) ?? [];
    const copywritingFor = copywrittenByUser.get(user.id) ?? [];
    const activity = activityOf(user.id);
    const saved = translationsById.get(user.id);
    const contentIn = (language: "en" | "bg") => ({
      jobTitle: textIn(saved?.jobTitle, language),
      about: textIn(saved?.about, language),
      metaDescription: textIn(saved?.meta?.description, language),
    });
    return {
      id: user.id,
      name: [user.firstName, user.lastName].filter(Boolean).join(" "),
      jobTitle: user.jobTitle,
      email: user.email,
      role: user.role,
      status: user.status,
      about: user.about,
      birthday: user.birthday,
      workBirthday: user.workBirthday,
      avatarUrl:
        user.profileImage && typeof user.profileImage === "object"
          ? user.profileImage.url
          : null,
      managedClients,
      publishingFor,
      copywritingFor,
      metaDescription: user.meta?.description,
      activity,
      // The author page exists once a post of theirs is published.
      authorHref: activity.posts.some((post) => post.href)
        ? getPathname({
            href: { pathname: "/authors/[slug]", params: { slug: user.slug || String(user.id) } },
            locale,
          })
        : null,
      // The local API skips field access, so apply the `documents` field's
      // rule (see fields/documentsField) here.
      documents: isAdminOrEditor(currentUser)
        ? (user.documents ?? []).flatMap(({ title, notes, file }) =>
            typeof file === "object" && file.url ? [{ title, notes, url: file.url }] : [],
          )
        : [],
      isSelf: user.id === currentUser.id,
      editValues: canManage
        ? {
            firstName: user.firstName ?? "",
            lastName: user.lastName ?? "",
            email: user.email,
            role: user.role,
            status: user.status,
            slug: user.slug ?? "",
            birthday: toDateInputValue(user.birthday),
            workBirthday: toDateInputValue(user.workBirthday),
            content: { en: contentIn("en"), bg: contentIn("bg") },
          }
        : null,
      clients: [
        // One entry per client, even with several roles on it.
        ...new Map(
          [...managedClients, ...publishingFor, ...copywritingFor].map((client) => [client.id, client.companyName]),
        ).values(),
      ],
    };
  });

  return <TeamTable members={members} canManage={canManage} />;
}

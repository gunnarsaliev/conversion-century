import { Suspense } from "react";
import { getPayload } from "payload";
import config from "@payload-config";

import { ClientsTable, type ClientsTableItem } from "@/components/dashboard/clients-table";
import type { User } from "../../../payload-types";
import { CLIENT_VIEWS, type ClientView } from "@/lib/client-views";
import { getClientFormOptions } from "@/lib/client-form-options";
import { toDateInputValue } from "@/lib/client-form-schema";
import { toClientFormValues } from "@/lib/client-form-values";
import { primaryContactName } from "@/lib/primary-contact";
import { requireDashboardUser } from "@/lib/dashboard-auth";
import { isAdmin } from "@/lib/roles";
import { toPerson as toTeamPerson } from "@/lib/task-comments";

// The list pages for Clients records: Clients, Leads and Consultations.
// A Suspense boundary here rather than a loading.tsx per page, which would
// also show the table skeleton while the [id] detail pages load.
function ClientsPage({ view }: { view: ClientView }) {
  return (
    <Suspense fallback={<ClientsTable view={view} clients={[]} isLoading />}>
      <Clients view={view} />
    </Suspense>
  );
}

async function Clients({ view }: { view: ClientView }) {
  const user = await requireDashboardUser();
  const payload = await getPayload({ config });
  const formOptions = await getClientFormOptions();
  const clients = await payload.find({
    collection: "clients",
    where: { status: { in: CLIENT_VIEWS[view].statuses } },
    depth: 2,
    // All of them: the table searches, filters and counts client-side.
    pagination: false,
    joins: {
      // High limit so done/total counts are accurate for realistic
      // checklist sizes; the drawer only ever displays the first few
      // entries client-side.
      checklistProgress: {
        limit: 500,
        count: true,
      },
    },
  });

  const toPerson = (entry: number | User) => {
    if (typeof entry !== "object") return null;
    return {
      id: entry.id,
      name:
        [entry.firstName, entry.lastName].filter(Boolean).join(" ") ||
        entry.email,
      avatarUrl:
        entry.profileImage && typeof entry.profileImage === "object"
          ? entry.profileImage.url
          : null,
    };
  };

  const tableItems: ClientsTableItem[] = clients.docs.map((client) => {
    const accountManagers = (client["Account Manager"] ?? [])
      .map(toPerson)
      .filter((person): person is NonNullable<typeof person> => person !== null);
    const publishers = (client["Publisher"] ?? [])
      .map(toPerson)
      .filter((person): person is NonNullable<typeof person> => person !== null);
    const copywriters = (client["Copywriter"] ?? [])
      .map(toPerson)
      .filter((person): person is NonNullable<typeof person> => person !== null);

    // One entry per person, even with several roles on the client.
    const team = [
      ...new Map(
        [...(client["Account Manager"] ?? []), ...(client.Publisher ?? []), ...(client.Copywriter ?? [])]
          .flatMap((entry) => toTeamPerson(entry) ?? [])
          .map((person) => [person.id, person] as const),
      ).values(),
    ];

    const services = (client.services ?? [])
      .filter(
        (service): service is Exclude<typeof service, string | number> =>
          typeof service === "object" && service !== null,
      )
      .map((service) => service.name);

    const checklistDocs = (client.checklistProgress?.docs ?? []).filter(
      (entry): entry is Exclude<typeof entry, number> =>
        typeof entry === "object" && entry !== null,
    );
    const checklist = checklistDocs
      .map((entry) => ({
        id: entry.id,
        status: entry.status,
        name:
          entry.checklistItem && typeof entry.checklistItem === "object"
            ? entry.checklistItem.name
            : null,
      }))
      .filter((entry) => Boolean(entry.name)) as {
      id: string | number;
      status: string;
      name: string;
    }[];

    return {
      id: client.id,
      companyName: client.companyName,
      logoUrl:
        client.logo && typeof client.logo === "object"
          ? client.logo.url
          : null,
      logoWidth:
        client.logo && typeof client.logo === "object"
          ? client.logo.width
          : null,
      logoHeight:
        client.logo && typeof client.logo === "object"
          ? client.logo.height
          : null,
      status: client.status,
      contactName: primaryContactName(client),
      email: client.email,
      phone: client.phone,
      accountManagers,
      publishers,
      copywriters,
      team,
      services,
      regions: client.region ?? [],
      websiteLinks: client.websiteLinks ?? [],
      websiteLoginLinks: client.websiteLoginLinks ?? [],
      reportUrls: client.reportUrls ?? [],
      linkBuildingDocsUrl: client["Link Building Docs"] ?? null,
      blogDocsUrl: client["Blog Docs"] ?? null,
      // Not-done items first so the quick view surfaces what's outstanding.
      checklist: [...checklist]
        .sort((a, b) => Number(a.status === "done") - Number(b.status === "done"))
        .slice(0, 5),
      checklistDoneCount: checklistDocs.filter(
        (entry) => entry.status === "done",
      ).length,
      checklistTotalCount: client.checklistProgress?.totalDocs ?? 0,
      addedOn: toDateInputValue(client.createdAt),
      formValues: toClientFormValues(client),
    };
  });

  return (
    <ClientsTable
      view={view}
      clients={tableItems}
      options={formOptions}
      currentUserId={user.collection === "users" ? user.id : null}
      canBulkDelete={isAdmin(user)}
    />
  );
}

export { ClientsPage };

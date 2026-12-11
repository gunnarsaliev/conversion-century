"use client";

import { Building2, CalendarClock, Eye, type LucideIcon, Pencil, Plus, Trash2, UserPlus } from "lucide-react";
import { useRouter } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { useDeferredValue, useMemo, useState } from "react";

import { deleteClient, deleteClients, updateClients } from "@/app/[locale]/(frontend)/dashboard/clients/actions";
import { BulkActions, type BulkField, useRowSelection } from "@/components/dashboard/bulk-actions";
import { ClientFormDrawer } from "@/components/dashboard/client-form-drawer";
import { ClientQuickView, type ClientQuickViewData } from "@/components/dashboard/client-quick-view";
import { ClientStatusSelect } from "@/components/dashboard/client-status-select";
import {
  EmptyValue,
  FilterMenu,
  ListValue,
  matchesPerson,
  type PersonFilter,
  SortMenu,
  sortRows,
  StatusMenu,
  TableCell,
  TableRow,
  TableShell,
  type TableSort,
  TextValue,
} from "@/components/dashboard/table-shell";
import { AssigneeAvatars } from "@/components/project-management/assignee-avatars";
import { Button } from "@/components/ui/button";
import { DropdownMenuItem } from "@/components/ui/dropdown-menu";
import type { ClientFormOptions } from "@/lib/client-form-schema";
import { CLIENT_STATUSES, clientSection } from "@/lib/client-status";
import { CLIENT_VIEWS, type ClientView } from "@/lib/client-views";
import { formatDashboardDate } from "@/lib/dashboard-locale-shared";
import { regionLabel, regionLabels } from "@/lib/regions";
import type { TaskPerson } from "@/lib/tasks";

// ---------------------------------------------------------------------------
// Clients table — /dashboard/clients, /dashboard/leads and
// /dashboard/consultations
// ---------------------------------------------------------------------------
//
// Filterable, sortable table of one view's Clients records. Status changes
// inline; a row click opens the client's quick view.

type ClientsTableItem = ClientQuickViewData & {
  // Everyone on the client (managers, publishers, copywriters), once each.
  team: TaskPerson[];
  // yyyy-mm-dd
  addedOn: string;
};

type ColumnKey = "status" | "contact" | "email" | "notes" | "services" | "team" | "region" | "checklist" | "added";
type Sort = TableSort<ColumnKey | "name">;

const VIEW_ICONS: Record<ClientView, LucideIcon> = {
  clients: Building2,
  leads: UserPlus,
  consultations: CalendarClock,
};

const COLUMN_WIDTHS: Record<ColumnKey, string> = {
  status: "min-w-36",
  contact: "min-w-44",
  email: "min-w-48",
  notes: "min-w-56",
  services: "min-w-48",
  team: "min-w-44",
  region: "min-w-44",
  checklist: "min-w-40",
  added: "min-w-36",
};

const CLIENT_COLUMNS: ColumnKey[] = ["status", "contact", "services", "team", "region", "checklist"];
// Not clients yet: how to reach them and what they asked for matters, and
// there's no checklist to work through.
const PIPELINE_COLUMNS: ColumnKey[] = ["status", "added", "contact", "email", "notes", "services", "team"];

const withoutFlag = (label: string) => label.slice(label.indexOf(" ") + 1);

// The Sort menu; the column headings offer the rest.
const SORT_PRESETS: { name: "default" | "name" | "status" | "checklist"; value: Sort }[] = [
  { name: "default", value: null },
  { name: "name", value: { key: "name", direction: "asc" } },
  { name: "status", value: { key: "status", direction: "asc" } },
  { name: "checklist", value: { key: "checklist", direction: "asc" } },
];

// Share of the checklist that's done.
const checklistProgress = (client: ClientsTableItem) =>
  client.checklistTotalCount ? (client.checklistDoneCount ?? 0) / client.checklistTotalCount : null;

// Email has its own column in the other views.
const contactLabel = (client: ClientsTableItem, view: ClientView) =>
  client.contactName ?? (view === "clients" ? client.email : null);

function ChecklistValue({ client }: { client: ClientsTableItem }) {
  const total = client.checklistTotalCount ?? 0;
  if (total === 0) return <EmptyValue />;
  const done = client.checklistDoneCount ?? 0;
  return (
    <span className="flex items-center gap-2.5">
      <span className="bg-muted h-1.5 w-16 overflow-hidden rounded-full" aria-hidden="true">
        <span className="block h-full rounded-full bg-emerald-500" style={{ width: `${(done / total) * 100}%` }} />
      </span>
      <span className="text-[13px] tabular-nums">
        {done}/{total}
      </span>
    </span>
  );
}

function ClientsTable({
  view,
  clients,
  options,
  currentUserId = null,
  canBulkDelete = false,
  isLoading = false,
}: {
  view: ClientView;
  clients: ClientsTableItem[];
  options?: ClientFormOptions;
  currentUserId?: number | null;
  canBulkDelete?: boolean;
  isLoading?: boolean;
}) {
  const { namespace, statuses, newStatus } = CLIENT_VIEWS[view];
  const columns = view === "clients" ? CLIENT_COLUMNS : PIPELINE_COLUMNS;
  // Leads and consultations have a single status; notes are free text.
  const isSortable = (key: ColumnKey) => key !== "notes" && (key !== "status" || statuses.length > 1);
  // Fields and actions are worded the same in every view…
  const t = useTranslations("Clients");
  // …the rest is the view's own.
  const tView = useTranslations(namespace);
  const locale = useLocale();
  const router = useRouter();

  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<string[]>(statuses);
  const [serviceFilter, setServiceFilter] = useState<(string | number)[]>([]);
  const [regionFilter, setRegionFilter] = useState<(string | number)[]>([]);
  const [teamFilter, setTeamFilter] = useState<PersonFilter>("all");
  const [sortBy, setSortBy] = useState<Sort>(null);
  const deferredSearchQuery = useDeferredValue(searchQuery);

  const [createOpen, setCreateOpen] = useState(false);
  // Quick view. It stays mounted (so it animates) and follows the client by
  // id to pick up refreshed data; the clicked copy remains while it closes
  // after the client was deleted or moved to another section.
  const [detailsOpen, setDetailsOpen] = useState(false);
  const [details, setDetails] = useState<ClientsTableItem | null>(clients[0] ?? null);
  const liveDetails = clients.find((client) => client.id === details?.id);
  const [editOpen, setEditOpen] = useState(false);
  const [editId, setEditId] = useState<ClientsTableItem["id"] | null>(null);
  const editClient = clients.find((client) => client.id === editId);

  // Filter choices: only services and regions some client has.
  const services = useMemo(() => {
    const used = new Set(clients.flatMap((client) => client.formValues.services));
    return (options?.services ?? [])
      .filter((service) => used.has(service.id))
      .map((service) => ({ value: service.id, label: service.name }));
  }, [clients, options]);
  const regions = useMemo(() => {
    return [...new Set(clients.flatMap((client) => client.regions ?? []))]
      .map((code) => ({ value: code, label: regionLabel(code, locale) }))
      .sort((a, b) => withoutFlag(a.label).localeCompare(withoutFlag(b.label), locale));
  }, [clients, locale]);

  const visibleClients = useMemo(() => {
    const query = deferredSearchQuery.trim().toLowerCase();
    const filtered = clients.filter((client) => {
      if (!statusFilter.includes(client.status)) return false;
      if (serviceFilter.length > 0 && !client.formValues.services.some((id) => serviceFilter.includes(id))) return false;
      if (regionFilter.length > 0 && !client.regions?.some((code) => regionFilter.includes(code))) return false;
      if (!matchesPerson(teamFilter, client.team.map((person) => person.id), currentUserId)) return false;
      if (!query) return true;

      return [
        client.companyName,
        client.contactName,
        client.email,
        client.phone,
        client.formValues.notes,
        ...(client.services ?? []),
        ...client.team.map((person) => person.name),
        ...(client.regions ?? []).map((code) => regionLabel(code, locale)),
        t(`status.${client.status}`),
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase()
        .includes(query);
    });

    const sortValue = (client: ClientsTableItem, key: ColumnKey | "name") => {
      switch (key) {
        case "name":
          return client.companyName;
        case "status":
          return statuses.findIndex((status) => status === client.status);
        case "contact":
          return contactLabel(client, view);
        case "email":
          return client.email;
        case "notes":
          return client.formValues.notes;
        case "services":
          return client.services?.join(", ");
        case "team":
          return client.team.map((person) => person.name).join(", ");
        case "region":
          // By name, not by the flag in front of it.
          return client.regions?.map((code) => withoutFlag(regionLabel(code, locale))).join(", ");
        case "checklist":
          return checklistProgress(client);
        case "added":
          return client.addedOn;
      }
    };
    return sortRows(filtered, sortBy, sortValue, (client) => client.companyName, locale);
  }, [
    clients,
    currentUserId,
    deferredSearchQuery,
    locale,
    regionFilter,
    serviceFilter,
    sortBy,
    statusFilter,
    statuses,
    t,
    teamFilter,
    view,
  ]);

  const activeFilterCount = serviceFilter.length + regionFilter.length + (teamFilter === "all" ? 0 : 1);

  const selection = useRowSelection(visibleClients);
  const bulkFields = useMemo<BulkField[]>(() => {
    const replaces = t("table.replacesHint");
    const people = (options?.users ?? []).map((user) => ({ value: user.id, label: user.name }));
    return [
      {
        key: "status",
        type: "select",
        label: t("form.status"),
        options: CLIENT_STATUSES.map((status) => ({ value: status, label: t(`status.${status}`) })),
      },
      {
        key: "services",
        type: "multi",
        label: t("fields.services"),
        hint: replaces,
        options: (options?.services ?? []).map((service) => ({ value: service.id, label: service.name })),
      },
      { key: "accountManagers", type: "multi", label: t("people.accountManagers"), hint: replaces, options: people },
      { key: "publishers", type: "multi", label: t("people.publishers"), hint: replaces, options: people },
      { key: "copywriters", type: "multi", label: t("people.copywriters"), hint: replaces, options: people },
      {
        key: "region",
        type: "multi",
        label: t("fields.region"),
        hint: replaces,
        options: Object.keys(regionLabels).map((code) => ({ value: code, label: regionLabel(code, locale) })),
      },
      { key: "contractDate", type: "date", label: t("form.contractDate") },
      { key: "notes", type: "textarea", label: t("detail.notes"), hint: replaces },
    ];
  }, [locale, options, t]);

  const resetControls = () => {
    setSearchQuery("");
    setStatusFilter(statuses);
    setServiceFilter([]);
    setRegionFilter([]);
    setTeamFilter("all");
    setSortBy(null);
  };

  const handleDelete = async (client: ClientsTableItem) => {
    if (!window.confirm(t("confirmDelete", { name: client.companyName }))) return;
    const result = await deleteClient(client.id);
    if (!result.success) window.alert(result.error);
    router.refresh();
  };

  const renderCell = (client: ClientsTableItem, column: ColumnKey) => {
    switch (column) {
      case "status":
        return <ClientStatusSelect clientId={client.id} status={client.status} />;
      case "contact":
        return (
          <TextValue
            value={contactLabel(client, view)}
            title={[client.contactName, client.email].filter(Boolean).join(" · ")}
          />
        );
      case "email":
        return client.email ? (
          <a href={`mailto:${client.email}`} className="min-w-0 underline-offset-2 hover:underline">
            <TextValue value={client.email} />
          </a>
        ) : (
          <EmptyValue />
        );
      case "notes":
        return <TextValue value={client.formValues.notes} />;
      case "services":
        return <ListValue values={client.services ?? []} />;
      case "team":
        return client.team.length > 0 ? (
          <AssigneeAvatars people={client.team} showName className="text-[13px]" />
        ) : (
          <span className="text-muted-foreground text-[13px]">{t("table.noTeam")}</span>
        );
      case "region":
        return <ListValue values={(client.regions ?? []).map((code) => regionLabel(code, locale))} />;
      case "checklist":
        return <ChecklistValue client={client} />;
      case "added":
        return (
          <TextValue
            value={formatDashboardDate(client.addedOn, locale, { dateStyle: "medium", timeZone: "UTC" })}
          />
        );
    }
  };

  return (
    <>
      <TableShell
        icon={VIEW_ICONS[view]}
        title={tView("title")}
        description={tView("description")}
        action={
          <Button size="sm" className="h-9 rounded-lg px-4" disabled={isLoading} onClick={() => setCreateOpen(true)}>
            <Plus className="mr-2 size-3.5" />
            {tView("new")}
          </Button>
        }
        nameLabel={t("table.columns.name")}
        columns={columns.map((key) => ({ key, label: t(`table.columns.${key}`), width: COLUMN_WIDTHS[key], sortable: isSortable(key) }))}
        sort={sortBy}
        onSortChange={setSortBy}
        isLoading={isLoading}
        countLabel={tView("table.visibleCount", { count: visibleClients.length })}
        visibleCount={visibleClients.length}
        totalCount={clients.length}
        searchLabel={tView("table.search")}
        searchQuery={searchQuery}
        onSearchQueryChange={setSearchQuery}
        menus={
          <>
            {/* Leads and consultations have a single status. */}
            {statuses.length > 1 ? (
              <StatusMenu
                choices={statuses.map((status) => ({ value: status, label: t(`status.${status}`) }))}
                selected={statusFilter}
                onChange={setStatusFilter}
                disabled={isLoading}
              />
            ) : null}
            <FilterMenu
              activeCount={activeFilterCount}
              disabled={isLoading}
              person={{
                label: t("table.columns.team"),
                meLabel: tView("table.mine"),
                users: options?.users ?? [],
                currentUserId,
                value: teamFilter,
                onChange: setTeamFilter,
              }}
              groups={[
                {
                  label: t("table.columns.services"),
                  choices: services,
                  selected: serviceFilter,
                  onChange: setServiceFilter,
                },
                {
                  label: t("table.columns.region"),
                  choices: regions,
                  selected: regionFilter,
                  onChange: setRegionFilter,
                },
              ]}
            />
            <SortMenu
              choices={SORT_PRESETS.filter(({ name }) => view === "clients" || name === "default" || name === "name").map(
                ({ name, value }) => ({ value, label: t(`table.sort.${name}`) }),
              )}
              value={sortBy}
              onChange={setSortBy}
              disabled={isLoading}
            />
          </>
        }
        hasControlsApplied={
          searchQuery.length > 0 ||
          activeFilterCount > 0 ||
          sortBy !== null ||
          statusFilter.length !== statuses.length
        }
        onReset={resetControls}
        selection={{
          selectedCount: selection.selectedRows.length,
          allSelected: selection.allSelected,
          onToggleAll: selection.toggleAll,
          actions: (
            <BulkActions
              rows={selection.selectedRows.map((client) => ({ id: client.id, name: client.companyName }))}
              itemsLabel={(count) => tView("table.visibleCount", { count })}
              fields={bulkFields}
              deleteFailedHint={t("table.deleteFailedHint")}
              onEdit={updateClients}
              onDelete={canBulkDelete ? deleteClients : undefined}
              onSelect={selection.select}
            />
          ),
        }}
        emptyTitle={tView("table.emptyTitle")}
        emptyBody={tView("table.emptyBody")}
        filteredTitle={tView("table.filteredTitle")}
      >
        {visibleClients.map((client) => (
          <TableRow
            key={client.id}
            name={client.companyName}
            logoUrl={client.logoUrl}
            selection={{ selected: selection.isSelected(client.id), onToggle: () => selection.toggle(client.id) }}
            onOpen={() => {
              setDetails(client);
              setDetailsOpen(true);
            }}
            menuLabel={t("quickView.actions")}
            menu={
              <>
                <DropdownMenuItem
                  onClick={() => router.push(`/dashboard/${clientSection(client.status)}/${client.id}`)}
                >
                  <Eye />
                  {t("quickView.viewDetails")}
                </DropdownMenuItem>
                <DropdownMenuItem
                  onClick={() => {
                    setEditId(client.id);
                    setEditOpen(true);
                  }}
                >
                  <Pencil />
                  {t("quickView.edit")}
                </DropdownMenuItem>
                <DropdownMenuItem variant="destructive" onClick={() => handleDelete(client)}>
                  <Trash2 />
                  {t("quickView.delete")}
                </DropdownMenuItem>
              </>
            }
          >
            {columns.map((column) => (
              <TableCell key={column} interactive={column === "status" || column === "email"}>
                {renderCell(client, column)}
              </TableCell>
            ))}
          </TableRow>
        ))}
      </TableShell>

      <ClientFormDrawer options={options} defaultStatus={newStatus} open={createOpen} onOpenChange={setCreateOpen} />

      {details ? (
        <ClientQuickView
          client={liveDetails ?? details}
          options={options}
          open={detailsOpen && liveDetails !== undefined}
          onOpenChange={setDetailsOpen}
        />
      ) : null}

      {/* Keyed: the form keeps its values while open, so switching clients
          without a remount would save one client's data onto another. */}
      {editClient ? (
        <ClientFormDrawer
          key={editClient.id}
          mode="edit"
          client={{ id: editClient.id, values: editClient.formValues }}
          options={options}
          open={editOpen}
          onOpenChange={setEditOpen}
        />
      ) : null}
    </>
  );
}

export { ClientsTable };
export type { ClientsTableItem };

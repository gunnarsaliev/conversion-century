"use client";

import { Eye, Pencil, Trash2, UsersRound } from "lucide-react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { useDeferredValue, useMemo, useState } from "react";

import { deleteTeamMember, deleteTeamMembers, updateTeamMembers } from "@/app/[locale]/(frontend)/dashboard/team/actions";
import { BulkActions, type BulkField, useRowSelection } from "@/components/dashboard/bulk-actions";
import {
  EmptyValue,
  FilterMenu,
  ListValue,
  SortMenu,
  sortRows,
  StatusMenu,
  TableCell,
  TableRow,
  TableShell,
  type TableSort,
  TextValue,
} from "@/components/dashboard/table-shell";
import { TeamMemberFormDrawer } from "@/components/dashboard/team-member-form-drawer";
import { TeamMemberQuickView, type TeamMemberQuickViewData } from "@/components/dashboard/team-member-quick-view";
import { TeamMemberStatusBadge } from "@/components/dashboard/team-member-status-badge";
import { Badge } from "@/components/ui/badge";
import { DropdownMenuItem } from "@/components/ui/dropdown-menu";

// ---------------------------------------------------------------------------
// Team table — /dashboard/team
// ---------------------------------------------------------------------------
//
// Filterable, sortable table of everyone who isn't inactive. A row click
// opens the quick view. Only admins change or remove people, so others get
// neither the row actions nor the checkboxes.

type TeamTableItem = TeamMemberQuickViewData & {
  id: number;
  // Every client the person works on, in any role.
  clients: string[];
};

const COLUMNS = [
  { key: "status", width: "min-w-32" },
  { key: "role", width: "min-w-32" },
  { key: "jobTitle", width: "min-w-48" },
  { key: "email", width: "min-w-56" },
  { key: "clients", width: "min-w-56" },
] as const;

type ColumnKey = (typeof COLUMNS)[number]["key"];
type SortKey = ColumnKey | "name";
type Sort = TableSort<SortKey>;

// The Sort menu; the column headings offer the rest.
const SORT_PRESETS: { name: "default" | "name" | "role"; value: Sort }[] = [
  { name: "default", value: null },
  { name: "name", value: { key: "name", direction: "asc" } },
  { name: "role", value: { key: "role", direction: "asc" } },
];

const STATUSES = ["active", "on-leave"] as const;
const ALL_STATUSES: string[] = [...STATUSES];
const ROLES = ["admin", "editor", "user"] as const;

const displayName = (member: TeamTableItem) => member.name || member.email || `#${member.id}`;

function TeamTable({
  members,
  canManage = false,
  isLoading = false,
}: {
  members: TeamTableItem[];
  canManage?: boolean;
  isLoading?: boolean;
}) {
  const t = useTranslations("Team");
  const locale = useLocale();
  const router = useRouter();

  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState(ALL_STATUSES);
  const [roleFilter, setRoleFilter] = useState<(string | number)[]>([]);
  const [sortBy, setSortBy] = useState<Sort>(null);
  const deferredSearchQuery = useDeferredValue(searchQuery);

  // The last opened person stays rendered while its drawer closes.
  const [details, setDetails] = useState<TeamTableItem | null>(null);
  const [detailsOpen, setDetailsOpen] = useState(false);
  const liveDetails = members.find((member) => member.id === details?.id);
  const [editId, setEditId] = useState<number | null>(null);
  const [editOpen, setEditOpen] = useState(false);
  const editMember = members.find((member) => member.id === editId);

  const visibleMembers = useMemo(() => {
    const query = deferredSearchQuery.trim().toLowerCase();
    const filtered = members.filter((member) => {
      if (!statusFilter.includes(member.status)) return false;
      if (roleFilter.length > 0 && !roleFilter.includes(member.role)) return false;
      if (!query) return true;

      return [member.name, member.email ?? "", member.jobTitle ?? "", t(`roles.${member.role}`), ...member.clients]
        .join(" ")
        .toLowerCase()
        .includes(query);
    });

    const sortValue = (member: TeamTableItem, key: SortKey) => {
      switch (key) {
        case "name":
          return displayName(member);
        case "status":
          return STATUSES.findIndex((status) => status === member.status);
        case "role":
          return ROLES.findIndex((role) => role === member.role);
        case "clients":
          return member.clients.length;
        default:
          return member[key];
      }
    };
    return sortRows(filtered, sortBy, sortValue, displayName, locale);
  }, [deferredSearchQuery, locale, members, roleFilter, sortBy, statusFilter, t]);

  const selection = useRowSelection(visibleMembers);
  const bulkFields: BulkField[] = [
    {
      key: "role",
      type: "select",
      label: t("table.columns.role"),
      options: ROLES.map((role) => ({ value: role, label: t(`roles.${role}`) })),
    },
    {
      key: "status",
      type: "select",
      label: t("table.columns.status"),
      hint: t("table.statusHint"),
      options: [...STATUSES, "inactive" as const].map((status) => ({ value: status, label: t(`status.${status}`) })),
    },
  ];

  const resetControls = () => {
    setSearchQuery("");
    setStatusFilter(ALL_STATUSES);
    setRoleFilter([]);
    setSortBy(null);
  };

  const handleDelete = async (member: TeamTableItem) => {
    if (!window.confirm(t("confirmDelete", { name: displayName(member) }))) return;
    const result = await deleteTeamMember(member.id);
    if (!result.success) window.alert(result.error);
    router.refresh();
  };

  const renderCell = (member: TeamTableItem, column: ColumnKey) => {
    switch (column) {
      case "status":
        return <TeamMemberStatusBadge status={member.status} />;
      case "role":
        return (
          <Badge className={member.role === "admin" ? "bg-primary/10 text-primary" : "bg-muted text-muted-foreground"}>
            {t(`roles.${member.role}`)}
          </Badge>
        );
      case "jobTitle":
        return <TextValue value={member.jobTitle} />;
      case "email":
        return member.email ? (
          <a href={`mailto:${member.email}`} className="min-w-0 underline-offset-2 hover:underline">
            <TextValue value={member.email} />
          </a>
        ) : (
          <EmptyValue />
        );
      case "clients":
        return <ListValue values={member.clients} />;
    }
  };

  return (
    <>
      <TableShell
        icon={UsersRound}
        minWidth="min-w-[1080px]"
        title={t("title")}
        description={t("description")}
        nameLabel={t("table.columns.name")}
        columns={COLUMNS.map(({ key, width }) => ({ key, width, label: t(`table.columns.${key}`), sortable: true }))}
        sort={sortBy}
        onSortChange={setSortBy}
        isLoading={isLoading}
        countLabel={t("table.visibleCount", { count: visibleMembers.length })}
        visibleCount={visibleMembers.length}
        totalCount={members.length}
        searchLabel={t("table.search")}
        searchQuery={searchQuery}
        onSearchQueryChange={setSearchQuery}
        menus={
          <>
            <StatusMenu
              choices={STATUSES.map((status) => ({ value: status, label: t(`status.${status}`) }))}
              selected={statusFilter}
              onChange={setStatusFilter}
              disabled={isLoading}
            />
            <FilterMenu
              activeCount={roleFilter.length}
              disabled={isLoading}
              groups={[
                {
                  label: t("table.columns.role"),
                  choices: ROLES.map((role) => ({ value: role, label: t(`roles.${role}`) })),
                  selected: roleFilter,
                  onChange: setRoleFilter,
                },
              ]}
            />
            <SortMenu
              choices={SORT_PRESETS.map(({ name, value }) => ({ value, label: t(`table.sort.${name}`) }))}
              value={sortBy}
              onChange={setSortBy}
              disabled={isLoading}
            />
          </>
        }
        hasControlsApplied={
          searchQuery.length > 0 ||
          roleFilter.length > 0 ||
          sortBy !== null ||
          statusFilter.length !== ALL_STATUSES.length
        }
        onReset={resetControls}
        selection={
          canManage
            ? {
                selectedCount: selection.selectedRows.length,
                allSelected: selection.allSelected,
                onToggleAll: selection.toggleAll,
                actions: (
                  <BulkActions
                    rows={selection.selectedRows.map((member) => ({ id: member.id, name: displayName(member) }))}
                    itemsLabel={(count) => t("table.visibleCount", { count })}
                    fields={bulkFields}
                    editFailedHint={t("table.editFailedHint")}
                    deleteFailedHint={t("table.deleteFailedHint")}
                    onEdit={updateTeamMembers}
                    onDelete={deleteTeamMembers}
                    onSelect={selection.select}
                  />
                ),
              }
            : undefined
        }
        emptyTitle={t("empty")}
        emptyBody={t("table.emptyBody")}
        filteredTitle={t("table.filteredTitle")}
      >
        {visibleMembers.map((member) => (
          <TableRow
            key={member.id}
            name={displayName(member)}
            media={
              <span className="bg-muted text-muted-foreground flex size-7 shrink-0 items-center justify-center overflow-hidden rounded-full border text-[10px] font-medium">
                {member.avatarUrl ? (
                  <Image src={member.avatarUrl} alt="" width={56} height={56} className="size-full object-cover" />
                ) : (
                  displayName(member).slice(0, 2).toUpperCase()
                )}
              </span>
            }
            selection={
              canManage
                ? { selected: selection.isSelected(member.id), onToggle: () => selection.toggle(member.id) }
                : undefined
            }
            onOpen={() => {
              setDetails(member);
              setDetailsOpen(true);
            }}
            menuLabel={t("actions")}
            menu={
              <>
                <DropdownMenuItem onClick={() => router.push(`/dashboard/team/${member.id}`)}>
                  <Eye />
                  {t("viewDetails")}
                </DropdownMenuItem>
                {canManage ? (
                  <>
                    <DropdownMenuItem
                      onClick={() => {
                        setEditId(member.id);
                        setEditOpen(true);
                      }}
                    >
                      <Pencil />
                      {t("edit")}
                    </DropdownMenuItem>
                    <DropdownMenuItem variant="destructive" onClick={() => handleDelete(member)}>
                      <Trash2 />
                      {t("delete")}
                    </DropdownMenuItem>
                  </>
                ) : null}
              </>
            }
          >
            {COLUMNS.map(({ key }) => (
              <TableCell key={key} interactive={key === "email"}>
                {renderCell(member, key)}
              </TableCell>
            ))}
          </TableRow>
        ))}
      </TableShell>

      {details ? (
        <TeamMemberQuickView
          key={`details-${details.id}`}
          member={liveDetails ?? details}
          canManage={canManage}
          open={detailsOpen && liveDetails !== undefined}
          onOpenChange={setDetailsOpen}
        />
      ) : null}

      {editMember ? (
        <TeamMemberFormDrawer member={editMember} open={editOpen} onOpenChange={setEditOpen} />
      ) : null}
    </>
  );
}

export { TeamTable };
export type { TeamTableItem };

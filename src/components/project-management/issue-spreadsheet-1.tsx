"use client";

import {
  ArrowUpDown,
  Building2,
  CalendarDays,
  ChevronDown,
  CircleDot,
  Flag,
  MoreHorizontal,
  Pencil,
  Plus,
  Repeat,
  Search,
  SlidersHorizontal,
  Trash2,
  X,
} from "lucide-react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { useDeferredValue, useMemo, useOptimistic, useState, useTransition } from "react";

import { deleteTask, setTaskStatus } from "@/app/[locale]/(frontend)/dashboard/tasks/actions";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { isTaskStatus } from "@/lib/task-options";
import type { TaskFormOptions } from "@/lib/tasks";
import { cn } from "@/lib/utils";

import { AssigneeAvatars } from "./assignee-avatars";
import { TaskDialog } from "./task-dialog";
import type { CommentPerson } from "@/lib/task-comments";
import {
  DEFAULT_VISIBLE_STATUSES,
  ISSUE_PRIORITY_OPTIONS,
  ISSUE_STATUS_OPTIONS,
  type IssuePriority,
  type IssueStatus,
  isOverdue,
  PRIORITY_CLASS_NAMES,
  PRIORITY_WEIGHT,
  PROJECT_ICON,
  type ProjectIssue,
  STATUS_STYLES,
} from "./issue-core";

// ---------------------------------------------------------------------------
// Issue spreadsheet — the Tasks collection at /dashboard/tasks
// ---------------------------------------------------------------------------
//
// Filterable, sortable table of every task. Status changes inline from the
// badge; a row click opens the task details dialog (view, edit, comment). Completing a recurring task
// creates its next occurrence on the server (Tasks collection hook), which
// router.refresh() then shows.

export const COLUMN_CONFIG = [
  { key: "group", width: "min-w-48" },
  { key: "status", width: "min-w-40" },
  { key: "priority", width: "min-w-32" },
  { key: "dueDate", width: "min-w-36" },
  { key: "assignee", width: "min-w-48" },
  { key: "recurring", width: "min-w-56" },
] as const;

type SpreadsheetSortKey = "manual" | "name" | "priority" | "due-date";
type AssigneeFilter = "all" | "me" | `user:${number}`;

export const toolbarButtonClassName = "h-9 w-full justify-center rounded-lg bg-white sm:w-auto dark:bg-input/30";

function StatusBadge({ issue }: { issue: ProjectIssue }) {
  const t = useTranslations("Tasks");
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [status, setOptimisticStatus] = useOptimistic(issue.status);
  const styles = STATUS_STYLES[status];

  const onValueChange = (value: unknown) => {
    if (!isTaskStatus(value) || value === status) return;
    startTransition(async () => {
      setOptimisticStatus(value);
      const result = await setTaskStatus(issue.id, value);
      if (!result.success) window.alert(result.error);
      router.refresh();
    });
  };

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        aria-label={t("status.change")}
        disabled={isPending}
        onClick={(event) => event.stopPropagation()}
        className={cn(
          "focus-visible:ring-ring/50 inline-flex h-6 cursor-pointer items-center gap-1.5 rounded-md border px-2 text-[11px] font-medium outline-none focus-visible:ring-3 disabled:opacity-70",
          styles.badgeClassName,
        )}
      >
        <span className={cn("size-1.5 rounded-full", styles.dotClassName)} />
        <span>{t(`status.${status}`)}</span>
        <ChevronDown className="size-3" aria-hidden="true" />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" onClick={(event) => event.stopPropagation()}>
        <DropdownMenuRadioGroup value={status} onValueChange={onValueChange}>
          {ISSUE_STATUS_OPTIONS.map((value) => (
            <DropdownMenuRadioItem key={value} value={value}>
              {t(`status.${value}`)}
            </DropdownMenuRadioItem>
          ))}
        </DropdownMenuRadioGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

function ProjectHeader(props: {
  view: TasksView;
  issueCount: number;
  totalCount: number;
  statusFilter: IssueStatus[];
  searchQuery: string;
  activeFilterCount: number;
  hasControlsApplied: boolean;
  sortBy: SpreadsheetSortKey;
  onToggleStatus: (status: IssueStatus) => void;
  onSearchQueryChange: (value: string) => void;
  priorityFilter: IssuePriority[];
  onPriorityToggle: (priority: IssuePriority) => void;
  clients: { id: number; name: string }[];
  clientFilter: number[];
  onClientToggle: (id: number) => void;
  users: { id: number; name: string }[];
  currentUserId: number | null;
  assigneeFilter: AssigneeFilter;
  onAssigneeFilterChange: (value: AssigneeFilter) => void;
  onSortChange: (value: SpreadsheetSortKey) => void;
  onResetControls: () => void;
  onAddIssue: () => void;
}) {
  const t = useTranslations("Tasks");
  const ProjectIcon = PROJECT_ICON;

  return (
    <>
      <div className="border-b">
        <div className="flex min-h-14 items-center gap-4 px-4 sm:px-6">
          <div className="flex min-w-0 flex-1 items-center gap-2">
            <div className="text-foreground flex size-7 shrink-0 items-center justify-center rounded-md border">
              <ProjectIcon className="size-4" />
            </div>
            <h1 className="text-foreground/85 truncate px-2 text-[14px] font-medium">
              {props.view === "mine" ? t("mine.title") : t("title")}
            </h1>
            <span className="text-muted-foreground hidden truncate text-[13px] md:inline">
              {props.view === "mine" ? t("mine.description") : t("description")}
            </span>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            <Button size="sm" className="h-9 rounded-lg px-4" onClick={props.onAddIssue}>
              <Plus className="mr-2 size-3.5" />
              {t("new")}
            </Button>
          </div>
        </div>
      </div>

      <div className="border-b px-4 py-3 sm:px-6">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex min-w-0 items-center justify-between gap-3">
            <span className="text-[15px] font-semibold">
              {t("visibleCount", { count: props.issueCount })}
              {props.issueCount !== props.totalCount ? (
                <span className="text-muted-foreground font-normal"> / {props.totalCount}</span>
              ) : null}
            </span>
            {props.hasControlsApplied && (
              <Button
                variant="ghost"
                size="sm"
                className="text-muted-foreground h-8 rounded-md px-2"
                onClick={props.onResetControls}
              >
                <X className="mr-1.5 size-3.5" />
                {t("reset")}
              </Button>
            )}
          </div>

          <div className="grid min-w-0 grid-cols-3 items-center gap-2 sm:flex sm:flex-row sm:items-center">
            <div className="relative col-span-3 min-w-0 sm:w-60 lg:w-72">
              <Search className="text-muted-foreground absolute top-1/2 left-3 size-4 -translate-y-1/2" />
              <Input
                value={props.searchQuery}
                onChange={(event) => props.onSearchQueryChange(event.target.value)}
                placeholder={t("search")}
                aria-label={t("search")}
                className="h-9 rounded-lg pl-9 shadow-none"
              />
            </div>

            <DropdownMenu>
              <DropdownMenuTrigger
                render={<Button variant="outline" size="sm" className={toolbarButtonClassName} />}
              >
                <CircleDot className="size-3.5" />
                {t("fields.status")}
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-52">
                <DropdownMenuGroup>
                  <DropdownMenuLabel>{t("filters.visibleStatuses")}</DropdownMenuLabel>
                  {ISSUE_STATUS_OPTIONS.map((status) => (
                    <DropdownMenuCheckboxItem
                      key={status}
                      checked={props.statusFilter.includes(status)}
                      onCheckedChange={() => props.onToggleStatus(status)}
                    >
                      {t(`status.${status}`)}
                    </DropdownMenuCheckboxItem>
                  ))}
                </DropdownMenuGroup>
              </DropdownMenuContent>
            </DropdownMenu>

            <DropdownMenu>
              <DropdownMenuTrigger
                render={<Button variant="outline" size="sm" className={toolbarButtonClassName} />}
              >
                <SlidersHorizontal className="size-3.5" />
                {t("filters.title")}
                {props.activeFilterCount > 0 ? (
                  <span className="bg-foreground text-background inline-flex min-w-5 items-center justify-center rounded-full px-1.5 text-[11px] font-medium">
                    {props.activeFilterCount}
                  </span>
                ) : null}
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="max-h-[70vh] w-60 overflow-y-auto">
                <DropdownMenuGroup>
                  <DropdownMenuLabel>{t("fields.priority")}</DropdownMenuLabel>
                  {ISSUE_PRIORITY_OPTIONS.map((priority) => (
                    <DropdownMenuCheckboxItem
                      key={priority}
                      checked={props.priorityFilter.includes(priority)}
                      onCheckedChange={() => props.onPriorityToggle(priority)}
                    >
                      {t(`priority.${priority}`)}
                    </DropdownMenuCheckboxItem>
                  ))}
                </DropdownMenuGroup>
                <DropdownMenuSeparator />
                <DropdownMenuGroup>
                  <DropdownMenuLabel>{t("fields.assignee")}</DropdownMenuLabel>
                  <DropdownMenuRadioGroup
                    value={props.assigneeFilter}
                    onValueChange={(value) => props.onAssigneeFilterChange(value as AssigneeFilter)}
                  >
                    <DropdownMenuRadioItem value="all">{t("filters.everyone")}</DropdownMenuRadioItem>
                    {props.currentUserId ? (
                      <DropdownMenuRadioItem value="me">{t("filters.me")}</DropdownMenuRadioItem>
                    ) : null}
                    {props.users
                      .filter((user) => user.id !== props.currentUserId)
                      .map((user) => (
                        <DropdownMenuRadioItem key={user.id} value={`user:${user.id}`}>
                          {user.name}
                        </DropdownMenuRadioItem>
                      ))}
                  </DropdownMenuRadioGroup>
                </DropdownMenuGroup>
                {props.clients.length > 0 && (
                  <>
                    <DropdownMenuSeparator />
                    <DropdownMenuGroup>
                      <DropdownMenuLabel>{t("fields.group")}</DropdownMenuLabel>
                      {props.clients.map((client) => (
                        <DropdownMenuCheckboxItem
                          key={client.id}
                          checked={props.clientFilter.includes(client.id)}
                          onCheckedChange={() => props.onClientToggle(client.id)}
                        >
                          {client.name}
                        </DropdownMenuCheckboxItem>
                      ))}
                    </DropdownMenuGroup>
                  </>
                )}
              </DropdownMenuContent>
            </DropdownMenu>

            <DropdownMenu>
              <DropdownMenuTrigger
                render={<Button variant="outline" size="sm" className={toolbarButtonClassName} />}
              >
                <ArrowUpDown className="size-3.5" />
                {t("sort.title")}
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-48">
                <DropdownMenuRadioGroup
                  value={props.sortBy}
                  onValueChange={(value) => props.onSortChange(value as SpreadsheetSortKey)}
                >
                  <DropdownMenuRadioItem value="manual">{t("sort.manual")}</DropdownMenuRadioItem>
                  <DropdownMenuRadioItem value="name">{t("sort.name")}</DropdownMenuRadioItem>
                  <DropdownMenuRadioItem value="priority">{t("sort.priority")}</DropdownMenuRadioItem>
                  <DropdownMenuRadioItem value="due-date">{t("sort.dueDate")}</DropdownMenuRadioItem>
                </DropdownMenuRadioGroup>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </div>
      </div>
    </>
  );
}

function SpreadsheetCell(props: { children: React.ReactNode; className?: string }) {
  return (
    <td
      className={cn(
        "h-11 border-r group-hover:bg-zinc-50 dark:group-hover:bg-zinc-900/60 border-b px-4 align-middle text-sm text-zinc-700 transition-colors dark:text-zinc-300",
        props.className,
      )}
    >
      {props.children}
    </td>
  );
}

// "all": every task (/dashboard/tasks). "mine": the page passes only the
// signed-in user's tasks (/dashboard/my-tasks); only the heading differs.
export type TasksView = "all" | "mine";

export function ProjectManagementIssueSpreadsheet1({
  issues,
  options,
  currentUserId,
  currentUser = null,
  initialTaskId = null,
  embedded = false,
  view = "all",
}: {
  issues: ProjectIssue[];
  options: TaskFormOptions;
  currentUserId: number | null;
  // The signed-in team member, for comments.
  currentUser?: CommentPerson | null;
  // Opens this task's details dialog on load (?task=<id>).
  initialTaskId?: number | null;
  embedded?: boolean;
  view?: TasksView;
}) {
  const t = useTranslations("Tasks");
  const router = useRouter();
  const [statusFilter, setStatusFilter] = useState<IssueStatus[]>(DEFAULT_VISIBLE_STATUSES);
  const [searchQuery, setSearchQuery] = useState("");
  const [priorityFilter, setPriorityFilter] = useState<IssuePriority[]>([]);
  const [clientFilter, setClientFilter] = useState<number[]>([]);
  const [assigneeFilter, setAssigneeFilter] = useState<AssigneeFilter>("all");
  const [sortBy, setSortBy] = useState<SpreadsheetSortKey>("manual");
  // The new-task dialog; a fresh key per opening resets the draft.
  const [newTask, setNewTask] = useState({ key: 0, open: false });
  const openNewTask = () => setNewTask((current) => ({ key: current.key + 1, open: true }));
  // Details dialog: follow the task by id so it picks up refreshed data.
  const [detailsId, setDetailsId] = useState<number | null>(initialTaskId);
  const [detailsOpen, setDetailsOpen] = useState(initialTaskId !== null);
  const detailsIssue = useMemo(() => issues.find((issue) => issue.id === detailsId) ?? null, [detailsId, issues]);
  const deferredSearchQuery = useDeferredValue(searchQuery);
  const today = new Date().toISOString().slice(0, 10);

  // Clients that have issues, for the filter menu.
  const issueClients = useMemo(() => {
    const byId = new Map<number, string>();
    for (const issue of issues) if (issue.client) byId.set(issue.client.id, issue.client.name);
    return [...byId].map(([id, name]) => ({ id, name })).sort((a, b) => a.name.localeCompare(b.name));
  }, [issues]);

  const visibleIssues = useMemo(() => {
    const normalizedQuery = deferredSearchQuery.trim().toLowerCase();
    const filtered = issues.filter((issue) => {
      if (!statusFilter.includes(issue.status)) return false;
      if (priorityFilter.length > 0 && !priorityFilter.includes(issue.priority)) return false;
      if (clientFilter.length > 0 && !(issue.client && clientFilter.includes(issue.client.id))) return false;
      if (assigneeFilter === "me" && !issue.assignees.some((person) => person.id === currentUserId)) return false;
      if (assigneeFilter.startsWith("user:") && !issue.assignees.some((person) => `user:${person.id}` === assigneeFilter)) return false;
      if (normalizedQuery.length === 0) return true;

      return [
        issue.name,
        issue.description,
        issue.client?.name ?? "",
        ...issue.assignees.map((person) => person.name),
        issue.recurrence?.offer?.label ?? "",
        t(`status.${issue.status}`),
        t(`priority.${issue.priority}`),
      ]
        .join(" ")
        .toLowerCase()
        .includes(normalizedQuery);
    });

    if (sortBy === "manual") return filtered;

    return [...filtered].sort((left, right) => {
      if (sortBy === "name") return left.name.localeCompare(right.name);
      if (sortBy === "priority") return PRIORITY_WEIGHT[left.priority] - PRIORITY_WEIGHT[right.priority];
      return left.dueDate.localeCompare(right.dueDate);
    });
  }, [assigneeFilter, clientFilter, currentUserId, deferredSearchQuery, issues, priorityFilter, sortBy, statusFilter, t]);

  const toggle = <T,>(setter: React.Dispatch<React.SetStateAction<T[]>>, value: T) =>
    setter((current) => (current.includes(value) ? current.filter((item) => item !== value) : [...current, value]));

  const activeFilterCount =
    priorityFilter.length + clientFilter.length + (assigneeFilter === "all" ? 0 : 1);
  const hasControlsApplied =
    searchQuery.length > 0 ||
    activeFilterCount > 0 ||
    sortBy !== "manual" ||
    statusFilter.length !== DEFAULT_VISIBLE_STATUSES.length ||
    statusFilter.some((status) => !DEFAULT_VISIBLE_STATUSES.includes(status));

  const resetControls = () => {
    setSearchQuery("");
    setStatusFilter(DEFAULT_VISIBLE_STATUSES);
    setPriorityFilter([]);
    setClientFilter([]);
    setAssigneeFilter("all");
    setSortBy("manual");
  };

  const handleDelete = async (issue: ProjectIssue) => {
    if (!window.confirm(t("deleteConfirm", { name: issue.name }))) return;
    const result = await deleteTask(issue.id);
    if (!result.success) window.alert(result.error);
    router.refresh();
  };

  const nameColumnClassName = embedded
    ? "w-[300px] max-w-[300px] min-w-[300px]"
    : "min-w-[320px] sm:min-w-[360px]";

  const tableHead = (
    <thead className="sticky top-0 z-20">
      <tr>
        <th
          className={cn(
            "bg-white dark:bg-background sticky top-0 z-30 h-11 border-r border-b px-4 text-left text-[13px] font-medium text-zinc-900 sm:left-0 dark:text-zinc-100",
            nameColumnClassName,
          )}
        >
          {t("fields.name")}
        </th>
        {COLUMN_CONFIG.map((column) => (
          <th
            key={column.key}
            className={cn(
              "bg-white dark:bg-background sticky top-0 z-20 h-11 border-r border-b px-4 text-left text-[13px] font-medium text-zinc-900 last:border-r-0 dark:text-zinc-100",
              column.width,
            )}
          >
            {t(`columns.${column.key}`)}
          </th>
        ))}
      </tr>
    </thead>
  );

  return (
    <>
      {/* Full-bleed: cancels #dashboard-main's padding and fills the white panel. */}
      <div className="bg-white dark:bg-background -m-3 flex h-[calc(100svh-3.5rem)] flex-col overflow-hidden sm:-m-4 md:-m-6 lg:h-[calc(100svh-4.5rem-2px)]">
        {!embedded ? (
          <ProjectHeader
            view={view}
            issueCount={visibleIssues.length}
            totalCount={issues.length}
            statusFilter={statusFilter}
            searchQuery={searchQuery}
            activeFilterCount={activeFilterCount}
            hasControlsApplied={hasControlsApplied}
            sortBy={sortBy}
            onToggleStatus={(status) => toggle(setStatusFilter, status)}
            onSearchQueryChange={setSearchQuery}
            priorityFilter={priorityFilter}
            onPriorityToggle={(priority) => toggle(setPriorityFilter, priority)}
            clients={issueClients}
            clientFilter={clientFilter}
            onClientToggle={(id) => toggle(setClientFilter, id)}
            users={options.users}
            currentUserId={currentUserId}
            assigneeFilter={assigneeFilter}
            onAssigneeFilterChange={setAssigneeFilter}
            onSortChange={setSortBy}
            onResetControls={resetControls}
            onAddIssue={() => openNewTask()}
          />
        ) : null}

        <div className="flex-1 overflow-hidden">
          <div className="horizontal-scrollbar vertical-scrollbar h-full overflow-auto">
            <table className="bg-white dark:bg-background w-full min-w-[1240px] border-separate border-spacing-0">
              {tableHead}
              {visibleIssues.length > 0 ? (
                <tbody>
                  {visibleIssues.map((issue) => {
                    const overdue = isOverdue(issue, today);
                    return (
                      <tr
                        key={issue.id}
                        className="group cursor-pointer"
                        onClick={() => {
                          setDetailsId(issue.id);
                          setDetailsOpen(true);
                        }}
                      >
                        <td
                          className={cn(
                            "bg-white dark:bg-background z-10 h-11 group-hover:bg-zinc-50 dark:group-hover:bg-zinc-900 border-r border-b px-4 align-middle transition-colors sm:sticky sm:left-0",
                            nameColumnClassName,
                          )}
                        >
                          <div className="flex items-center justify-between gap-3">
                            <div className="min-w-0">
                              <div className="flex items-center gap-3">
                                <span className="shrink-0 text-[11px] font-medium tracking-[0.12em] text-zinc-500 uppercase dark:text-zinc-400">
                                  #{issue.id}
                                </span>
                                <span className="truncate text-[13px] font-medium text-zinc-900 dark:text-zinc-100">
                                  {issue.name}
                                </span>
                              </div>
                            </div>
                            <DropdownMenu>
                              <DropdownMenuTrigger
                                onClick={(event) => event.stopPropagation()}
                                render={
                                  <Button
                                    variant="ghost"
                                    size="icon"
                                    aria-label={t("rowActions")}
                                    className="text-muted-foreground size-7 shrink-0 rounded-md opacity-0 transition-opacity group-hover:opacity-100 focus-visible:opacity-100 data-popup-open:opacity-100"
                                  />
                                }
                              >
                                <MoreHorizontal className="size-4" />
                              </DropdownMenuTrigger>
                              <DropdownMenuContent align="end" onClick={(event) => event.stopPropagation()}>
                                <DropdownMenuItem
                                  onClick={() => {
                                    setDetailsId(issue.id);
                                    setDetailsOpen(true);
                                  }}
                                >
                                  <Pencil />
                                  {t("edit")}
                                </DropdownMenuItem>
                                <DropdownMenuItem variant="destructive" onClick={() => handleDelete(issue)}>
                                  <Trash2 />
                                  {t("delete")}
                                </DropdownMenuItem>
                              </DropdownMenuContent>
                            </DropdownMenu>
                          </div>
                        </td>

                        <SpreadsheetCell>
                          <div className="inline-flex min-w-0 items-center gap-2">
                            <Building2 className="text-muted-foreground size-3.5 shrink-0" />
                            <span className="truncate">{issue.client?.name ?? "—"}</span>
                          </div>
                        </SpreadsheetCell>

                        <SpreadsheetCell>
                          <StatusBadge issue={issue} />
                        </SpreadsheetCell>

                        <SpreadsheetCell>
                          <div className="inline-flex items-center gap-2">
                            <Flag className={cn("size-3.5", PRIORITY_CLASS_NAMES[issue.priority])} />
                            <span>{t(`priority.${issue.priority}`)}</span>
                          </div>
                        </SpreadsheetCell>

                        <SpreadsheetCell>
                          <div
                            className={cn(
                              "inline-flex items-center gap-2",
                              overdue && "font-medium text-red-600 dark:text-red-400",
                            )}
                            title={overdue ? t("overdue") : undefined}
                          >
                            <CalendarDays className={cn("size-3.5", !overdue && "text-muted-foreground")} />
                            <span>{issue.dueDate || "-"}</span>
                          </div>
                        </SpreadsheetCell>

                        <SpreadsheetCell>
                          {issue.assignees.length > 0 ? (
                            <AssigneeAvatars people={issue.assignees} showName className="text-[13px]" />
                          ) : (
                            <span className="text-muted-foreground">{t("noAssignee")}</span>
                          )}
                        </SpreadsheetCell>

                        <SpreadsheetCell className="border-r-0">
                          {issue.recurrence ? (
                            <div className="inline-flex min-w-0 items-center gap-2">
                              <Repeat className="text-muted-foreground size-3.5 shrink-0" />
                              <span>{t(`frequency.${issue.recurrence.frequency}`)}</span>
                              {issue.recurrence.offer ? (
                                <a
                                  href={`/offers/${issue.recurrence.offer.id}`}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  onClick={(event) => event.stopPropagation()}
                                  className="text-muted-foreground hover:text-foreground truncate text-[12px] underline-offset-2 hover:underline"
                                >
                                  {issue.recurrence.offer.label}
                                </a>
                              ) : null}
                            </div>
                          ) : (
                            <span className="text-muted-foreground">{t("frequency.none")}</span>
                          )}
                        </SpreadsheetCell>
                      </tr>
                    );
                  })}
                </tbody>
              ) : null}
            </table>

            {visibleIssues.length === 0 && (
              <div className="bg-white dark:bg-background flex min-h-[360px] items-center justify-center px-6 py-10">
                <div className="bg-white dark:bg-background w-full max-w-md rounded-2xl border px-8 py-10 text-center shadow-sm">
                  <div className="mx-auto border mb-4 flex size-12 items-center justify-center rounded-2xl">
                    <Search className="text-muted-foreground size-5" />
                  </div>
                  <div className="flex flex-col gap-2">
                    <p className="text-base font-semibold">
                      {hasControlsApplied ? t("empty.filteredTitle") : t("empty.title")}
                    </p>
                    <p className="text-muted-foreground text-sm">
                      {hasControlsApplied ? t("empty.filteredBody") : t("empty.body")}
                    </p>
                  </div>
                  <Button
                    variant="outline"
                    size="sm"
                    className="mt-5 h-9 gap-1.5 bg-white dark:bg-input/30"
                    onClick={hasControlsApplied ? resetControls : () => openNewTask()}
                  >
                    {hasControlsApplied ? <X className="size-3.5" /> : <Plus className="size-3.5" />}
                    {hasControlsApplied ? t("empty.reset") : t("new")}
                  </Button>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      <TaskDialog
        key={`new-${newTask.key}`}
        creating
        issue={null}
        open={newTask.open}
        onOpenChange={(value) => setNewTask((current) => ({ ...current, open: value }))}
        options={options}
        currentUser={currentUser}
      />

      <TaskDialog
        issue={detailsIssue}
        open={detailsOpen && detailsIssue !== null}
        onOpenChange={setDetailsOpen}
        options={options}
        currentUser={currentUser}
      />
    </>
  );
}

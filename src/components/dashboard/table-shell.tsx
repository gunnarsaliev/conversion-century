"use client";

import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  ChevronRight,
  CircleDot,
  type LucideIcon,
  MoreHorizontal,
  Search,
  SlidersHorizontal,
  X,
} from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useTranslations } from "next-intl";

import { toolbarButtonClassName } from "@/components/project-management/issue-spreadsheet-1";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";

// ---------------------------------------------------------------------------
// Table shell — the frame of the dashboard's tables (clients, offers, team,
// media, price list, SEO …)
// ---------------------------------------------------------------------------
//
// Same look as the tasks table (project-management/issue-spreadsheet-1): a
// full-bleed panel with a header, a toolbar (count, search, menus) and a
// scrolling table whose heading row and first column stay in view. The tables
// own their data, filters and rows. With `isLoading` the same chrome renders,
// disabled, around skeleton rows, so nothing jumps when the data arrives.

const NAME_COLUMN = "min-w-[280px] sm:min-w-[320px]";
const HEAD_CELL =
  "bg-white dark:bg-background sticky top-0 h-11 border-r border-b px-4 text-left text-[13px] font-medium text-zinc-900 last:border-r-0 dark:text-zinc-100";
const BODY_CELL =
  "h-11 border-r border-b px-4 align-middle text-sm text-zinc-700 transition-colors last:border-r-0 group-hover:bg-zinc-50 group-data-selected:bg-zinc-100 dark:text-zinc-300 dark:group-data-selected:bg-zinc-800/60 dark:group-hover:bg-zinc-900/60";

const SKELETON_ROWS = 10;
// Varying widths so the rows don't look stamped out.
const SKELETON_NAME_WIDTHS = ["w-3/5", "w-2/5", "w-1/2", "w-3/4", "w-2/3"];

// Adds `value` to a filter's selection, or removes it.
const toggled = <T,>(values: T[], value: T) =>
  values.includes(value) ? values.filter((item) => item !== value) : [...values, value];

// The sorted column; null is the order the records came in.
type TableSort<K extends string> = { key: K; direction: "asc" | "desc" } | null;

// Rows without a value stay last in both directions; ties go by name, A–Z.
function sortRows<T, K extends string>(
  rows: T[],
  sort: TableSort<K>,
  valueOf: (row: T, key: K) => string | number | null | undefined,
  nameOf: (row: T) => string,
  locale: string,
): T[] {
  if (!sort) return rows;
  const { compare } = new Intl.Collator(locale, { numeric: true });
  const sign = sort.direction === "asc" ? 1 : -1;
  return [...rows].sort((a, b) => {
    const left = valueOf(a, sort.key) ?? "";
    const right = valueOf(b, sort.key) ?? "";
    const byName = compare(nameOf(a), nameOf(b));
    if (left === "" || right === "") return Number(left === "") - Number(right === "") || byName;
    const order =
      typeof left === "number" && typeof right === "number" ? left - right : compare(String(left), String(right));
    return order * sign || byName;
  });
}

type TableColumn<K extends string> = { key: K; label: string; width: string; sortable: boolean };

type TableShellProps<K extends string> = {
  icon: LucideIcon;
  title: string;
  description: string;
  // The section a sub-page belongs to, linked before the title.
  parent?: { label: string; href: string };
  // Links to sibling pages, in a row under the header.
  tabs?: React.ReactNode;
  // The page's main button; also shown when there are no records at all.
  action?: React.ReactNode;
  // The first (sticky) column's heading, then the others.
  nameLabel: string;
  columns: TableColumn<K>[];
  sort: TableSort<K | "name">;
  onSortChange: (sort: TableSort<K | "name">) => void;
  isLoading?: boolean;
  // "12 clients"
  countLabel: string;
  visibleCount: number;
  totalCount: number;
  searchLabel: string;
  searchQuery: string;
  onSearchQueryChange: (value: string) => void;
  // StatusMenu, FilterMenu, SortMenu
  menus: React.ReactNode;
  // Width below which the table scrolls sideways.
  minWidth?: string;
  // Whether search, filters or sorting differ from the defaults.
  hasControlsApplied: boolean;
  onReset: () => void;
  // Adds a select-all checkbox; pass `selection` to every TableRow too.
  selection?: {
    selectedCount: number;
    allSelected: boolean;
    onToggleAll: () => void;
    // Replaces the count while rows are selected, e.g. <BulkActions>.
    actions: React.ReactNode;
  };
  emptyTitle: string;
  emptyBody: string;
  filteredTitle: string;
  // <TableRow>s
  children: React.ReactNode;
};

function TableShell<K extends string>({
  icon: Icon,
  title,
  description,
  parent,
  tabs,
  action,
  nameLabel,
  columns,
  sort,
  onSortChange,
  isLoading = false,
  countLabel,
  visibleCount,
  totalCount,
  searchLabel,
  searchQuery,
  onSearchQueryChange,
  menus,
  minWidth = "min-w-[1240px]",
  hasControlsApplied,
  onReset,
  selection,
  emptyTitle,
  emptyBody,
  filteredTitle,
  children,
}: TableShellProps<K>) {
  const t = useTranslations("Table");
  const headCellProps = { sort, onSortChange, disabled: isLoading };

  return (
    // Full-bleed: cancels #dashboard-main's padding and fills the white panel.
    <div
      aria-busy={isLoading}
      className="dark:bg-background -m-3 flex h-[calc(100svh-3.5rem)] flex-col overflow-hidden bg-white sm:-m-4 md:-m-6 lg:h-[calc(100svh-4.5rem-2px)]"
    >
      <div className="border-b">
        <div className="flex min-h-14 items-center gap-4 px-4 sm:px-6">
          <div className="flex min-w-0 flex-1 items-center gap-2">
            <div className="text-foreground flex size-7 shrink-0 items-center justify-center rounded-md border">
              <Icon className="size-4" aria-hidden="true" />
            </div>
            <h1 className="text-foreground/85 flex min-w-0 items-center gap-1 px-2 text-[14px] font-medium md:shrink-0">
              {parent ? (
                <>
                  <Link href={parent.href} className="text-muted-foreground hover:text-foreground shrink-0">
                    {parent.label}
                  </Link>
                  <ChevronRight className="text-muted-foreground size-3.5 shrink-0" aria-hidden="true" />
                </>
              ) : null}
              <span className="truncate">{title}</span>
            </h1>
            <span className="text-muted-foreground hidden truncate text-[13px] md:inline" title={description}>
              {description}
            </span>
          </div>
          {action}
        </div>
      </div>

      {tabs ? <div className="overflow-x-auto border-b px-4 py-2 sm:px-6">{tabs}</div> : null}

      <div className="border-b px-4 py-3 sm:px-6">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex min-h-8 min-w-0 items-center justify-between gap-3">
            {isLoading ? (
              <Skeleton className="h-5 w-24" />
            ) : selection && selection.selectedCount > 0 ? (
              selection.actions
            ) : (
              <span className="text-[15px] font-semibold">
                {countLabel}
                {visibleCount !== totalCount ? (
                  <span className="text-muted-foreground font-normal"> / {totalCount}</span>
                ) : null}
              </span>
            )}
            {hasControlsApplied && !selection?.selectedCount && (
              <Button
                variant="ghost"
                size="sm"
                className="text-muted-foreground h-8 rounded-md px-2"
                onClick={onReset}
              >
                <X className="mr-1.5 size-3.5" />
                {t("reset")}
              </Button>
            )}
          </div>

          <div className="flex min-w-0 flex-wrap items-center gap-2 sm:flex-nowrap">
            <div className="relative w-full min-w-0 sm:w-60 lg:w-72">
              <Search className="text-muted-foreground absolute top-1/2 left-3 size-4 -translate-y-1/2" />
              <Input
                value={searchQuery}
                disabled={isLoading}
                onChange={(event) => onSearchQueryChange(event.target.value)}
                placeholder={searchLabel}
                aria-label={searchLabel}
                className="h-9 rounded-lg pl-9 shadow-none"
              />
            </div>
            {menus}
          </div>
        </div>
      </div>

      <div className="min-h-0 flex-1 overflow-hidden">
        <div className="horizontal-scrollbar vertical-scrollbar h-full overflow-auto">
          <table className={cn("dark:bg-background w-full border-separate border-spacing-0 bg-white", minWidth)}>
            <thead className="sticky top-0 z-20">
              <tr>
                <HeadCell
                  {...headCellProps}
                  column="name"
                  label={nameLabel}
                  sortable
                  leading={
                    selection ? (
                      <Checkbox
                        className="ml-4"
                        aria-label={t("selectAll")}
                        disabled={isLoading || visibleCount === 0}
                        checked={selection.allSelected}
                        indeterminate={selection.selectedCount > 0 && !selection.allSelected}
                        onCheckedChange={selection.onToggleAll}
                      />
                    ) : null
                  }
                  className={cn(NAME_COLUMN, "z-30 sm:left-0")}
                />
                {columns.map((column) => (
                  <HeadCell
                    {...headCellProps}
                    key={column.key}
                    column={column.key}
                    label={column.label}
                    sortable={column.sortable}
                    className={cn(column.width, "z-20")}
                  />
                ))}
              </tr>
            </thead>
            <tbody>
              {isLoading
                ? Array.from({ length: SKELETON_ROWS }, (_, row) => (
                    <tr key={row}>
                      <td className={cn(BODY_CELL, NAME_COLUMN)}>
                        <div className="flex items-center gap-3">
                          {selection ? <Skeleton className="size-4 shrink-0" /> : null}
                          <Skeleton className="h-7 w-10 shrink-0" />
                          <Skeleton
                            className={cn("h-3.5", SKELETON_NAME_WIDTHS[row % SKELETON_NAME_WIDTHS.length])}
                          />
                        </div>
                      </td>
                      {columns.map((column) => (
                        <td key={column.key} className={BODY_CELL}>
                          <Skeleton className={column.key === "status" ? "h-5 w-20 rounded-full" : "h-3.5 w-28"} />
                        </td>
                      ))}
                    </tr>
                  ))
                : children}
            </tbody>
          </table>

          {!isLoading && visibleCount === 0 && (
            <div className="flex min-h-[360px] items-center justify-center px-6 py-10">
              <div className="dark:bg-background flex w-full max-w-md flex-col items-center rounded-2xl border bg-white px-8 py-10 text-center shadow-sm">
                <div className="mb-4 flex size-12 items-center justify-center rounded-2xl border">
                  <Search className="text-muted-foreground size-5" />
                </div>
                <p className="text-base font-semibold">{hasControlsApplied ? filteredTitle : emptyTitle}</p>
                <p className="text-muted-foreground mt-2 mb-5 text-sm">
                  {hasControlsApplied ? t("empty.filteredBody") : emptyBody}
                </p>
                {hasControlsApplied ? (
                  <Button
                    variant="outline"
                    size="sm"
                    className="dark:bg-input/30 h-9 gap-1.5 bg-white"
                    onClick={onReset}
                  >
                    <X className="size-3.5" />
                    {t("empty.reset")}
                  </Button>
                ) : (
                  action
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

// A column heading. Clicking a sortable one sorts ascending, then
// descending, then goes back to the default order.
function HeadCell<K extends string>({
  column,
  label,
  sortable,
  sort,
  onSortChange,
  disabled,
  leading,
  className,
}: {
  column: K;
  label: string;
  sortable: boolean;
  sort: TableSort<K>;
  onSortChange: (sort: TableSort<K>) => void;
  disabled: boolean;
  // Before the label, e.g. the select-all checkbox.
  leading?: React.ReactNode;
  className: string;
}) {
  if (!sortable) return <th className={cn(HEAD_CELL, className)}>{label}</th>;

  const direction = sort?.key === column ? sort.direction : null;
  const Arrow = direction === "asc" ? ArrowUp : direction === "desc" ? ArrowDown : ArrowUpDown;
  return (
    <th
      aria-sort={direction === "asc" ? "ascending" : direction === "desc" ? "descending" : undefined}
      className={cn(HEAD_CELL, "p-0", className)}
    >
      <div className="flex h-full items-center">
        {leading}
        <button
          type="button"
          disabled={disabled}
          onClick={() =>
            onSortChange(direction === "desc" ? null : { key: column, direction: direction === "asc" ? "desc" : "asc" })
          }
          className="group/sort focus-visible:ring-ring/50 flex h-full min-w-0 flex-1 cursor-pointer items-center gap-1.5 px-4 text-left whitespace-nowrap outline-none hover:bg-zinc-50 focus-visible:ring-3 focus-visible:ring-inset disabled:pointer-events-none dark:hover:bg-zinc-900"
        >
          {label}
          <Arrow
            className={cn("size-3.5 shrink-0", !direction && "text-muted-foreground/60 group-hover/sort:text-foreground")}
            aria-hidden="true"
          />
        </button>
      </div>
    </th>
  );
}

// ---------------------------------------------------------------------------
// Toolbar menus
// ---------------------------------------------------------------------------

function ToolbarMenu({
  icon: Icon,
  label,
  badge = 0,
  disabled,
  className,
  children,
}: {
  icon: LucideIcon;
  label: string;
  badge?: number;
  disabled?: boolean;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        disabled={disabled}
        render={<Button variant="outline" size="sm" className={cn(toolbarButtonClassName, "flex-1 sm:flex-none")} />}
      >
        <Icon className="size-3.5" />
        {label}
        {badge > 0 ? (
          <span className="bg-foreground text-background inline-flex min-w-5 items-center justify-center rounded-full px-1.5 text-[11px] font-medium">
            {badge}
          </span>
        ) : null}
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className={cn("max-h-[70vh] w-52 overflow-y-auto", className)}>
        {children}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

type Choice<T> = { value: T; label: string };

// A labelled group of checkboxes inside a menu.
function CheckboxGroup<T extends string | number>({
  label,
  choices,
  selected,
  onChange,
}: {
  label: string;
  choices: Choice<T>[];
  selected: T[];
  onChange: (selected: T[]) => void;
}) {
  return (
    <DropdownMenuGroup>
      <DropdownMenuLabel>{label}</DropdownMenuLabel>
      {choices.map((choice) => (
        <DropdownMenuCheckboxItem
          key={choice.value}
          checked={selected.includes(choice.value)}
          onCheckedChange={() => onChange(toggled(selected, choice.value))}
        >
          {choice.label}
        </DropdownMenuCheckboxItem>
      ))}
    </DropdownMenuGroup>
  );
}

function StatusMenu({
  choices,
  selected,
  onChange,
  disabled,
}: {
  choices: Choice<string>[];
  selected: string[];
  onChange: (selected: string[]) => void;
  disabled?: boolean;
}) {
  const t = useTranslations("Table");
  return (
    <ToolbarMenu icon={CircleDot} label={t("status")} disabled={disabled}>
      <CheckboxGroup label={t("visibleStatuses")} choices={choices} selected={selected} onChange={onChange} />
    </ToolbarMenu>
  );
}

// "all", "me" (the signed-in team member) or one user.
type PersonFilter = "all" | "me" | `user:${number}`;

const matchesPerson = (filter: PersonFilter, personIds: number[], currentUserId: number | null) =>
  filter === "all" || personIds.some((id) => (filter === "me" ? id === currentUserId : `user:${id}` === filter));

// An optional choice of person, then any number of checkbox groups (empty ones are
// left out).
function FilterMenu({
  activeCount,
  disabled,
  person,
  groups,
}: {
  activeCount: number;
  disabled?: boolean;
  person?: {
    label: string;
    meLabel: string;
    users: { id: number; name: string }[];
    currentUserId: number | null;
    value: PersonFilter;
    onChange: (value: PersonFilter) => void;
  };
  groups: {
    label: string;
    choices: Choice<string | number>[];
    selected: (string | number)[];
    onChange: (selected: (string | number)[]) => void;
  }[];
}) {
  const t = useTranslations("Table");
  return (
    <ToolbarMenu icon={SlidersHorizontal} label={t("filters")} badge={activeCount} disabled={disabled} className="w-60">
      {person ? (
        <DropdownMenuGroup>
          <DropdownMenuLabel>{person.label}</DropdownMenuLabel>
          <DropdownMenuRadioGroup value={person.value} onValueChange={(value) => person.onChange(value as PersonFilter)}>
            <DropdownMenuRadioItem value="all">{t("everyone")}</DropdownMenuRadioItem>
            {person.currentUserId ? <DropdownMenuRadioItem value="me">{person.meLabel}</DropdownMenuRadioItem> : null}
            {person.users
              .filter((user) => user.id !== person.currentUserId)
              .map((user) => (
                <DropdownMenuRadioItem key={user.id} value={`user:${user.id}`}>
                  {user.name}
                </DropdownMenuRadioItem>
              ))}
          </DropdownMenuRadioGroup>
        </DropdownMenuGroup>
      ) : null}
      {groups
        .filter((group) => group.choices.length > 0)
        .map((group, index) => (
          <div key={group.label}>
            {person || index > 0 ? <DropdownMenuSeparator /> : null}
            <CheckboxGroup {...group} />
          </div>
        ))}
    </ToolbarMenu>
  );
}

// Named shortcuts for common orders. Nothing is checked while the headings
// sort by something else.
function SortMenu<K extends string>({
  choices,
  value,
  onChange,
  disabled,
}: {
  choices: Choice<TableSort<K>>[];
  value: TableSort<K>;
  onChange: (value: TableSort<K>) => void;
  disabled?: boolean;
}) {
  const t = useTranslations("Table");
  const idOf = (sort: TableSort<K>) => (sort ? `${sort.key}:${sort.direction}` : "default");
  return (
    <ToolbarMenu icon={ArrowUpDown} label={t("sort")} disabled={disabled} className="w-56">
      <DropdownMenuRadioGroup
        value={idOf(value)}
        onValueChange={(next) => onChange(choices.find((choice) => idOf(choice.value) === next)?.value ?? null)}
      >
        {choices.map((choice) => (
          <DropdownMenuRadioItem key={idOf(choice.value)} value={idOf(choice.value)}>
            {choice.label}
          </DropdownMenuRadioItem>
        ))}
      </DropdownMenuRadioGroup>
    </ToolbarMenu>
  );
}

// ---------------------------------------------------------------------------
// Rows and cells
// ---------------------------------------------------------------------------

// A row that opens its record on click, with its picture, name and ⋯ menu in
// the sticky first cell.
function TableRow({
  name,
  logoUrl,
  media,
  nameClassName = "max-w-48",
  detail,
  onOpen,
  menuLabel,
  menu,
  selection,
  children,
}: {
  name: string;
  logoUrl?: string | null;
  // Shown instead of the logo; null for nothing.
  media?: React.ReactNode;
  nameClassName?: string;
  // Small muted text before the name, e.g. "#12".
  detail?: string;
  onOpen: () => void;
  menuLabel: string;
  // DropdownMenuItems
  menu: React.ReactNode;
  selection?: { selected: boolean; onToggle: () => void };
  children: React.ReactNode;
}) {
  const t = useTranslations("Table");
  return (
    <tr className="group cursor-pointer" data-selected={selection?.selected || undefined} onClick={onOpen}>
      <td
        className={cn(
          BODY_CELL,
          NAME_COLUMN,
          // Opaque: the other columns scroll underneath.
          "dark:bg-background z-10 bg-white sm:sticky sm:left-0 dark:group-hover:bg-zinc-900 dark:group-data-selected:bg-zinc-800",
        )}
      >
        <div className="flex items-center justify-between gap-3">
          <div className="flex min-w-0 items-center gap-3">
            {selection ? (
              // Clicks around the checkbox are swallowed, so a near miss
              // doesn't open the record.
              <span className="-my-3 -ml-4 flex shrink-0 py-3 pr-1 pl-4" onClick={(event) => event.stopPropagation()}>
                <Checkbox
                  aria-label={t("selectRow", { name })}
                  checked={selection.selected}
                  onCheckedChange={selection.onToggle}
                />
              </span>
            ) : null}
            {media === undefined ? (
              <span className="flex h-7 w-10 shrink-0 items-center justify-center overflow-hidden rounded">
                {logoUrl ? (
                  <Image src={logoUrl} alt="" width={80} height={56} className="size-full object-contain" />
                ) : (
                  <span className="bg-muted text-muted-foreground flex size-7 items-center justify-center rounded border text-[10px] font-medium">
                    {name.slice(0, 2).toUpperCase()}
                  </span>
                )}
              </span>
            ) : (
              media
            )}
            {detail ? (
              <span className="shrink-0 text-[11px] font-medium text-zinc-500 dark:text-zinc-400">{detail}</span>
            ) : null}
            {/* Keyboard access; its click bubbles to the row. */}
            <button
              type="button"
              title={name}
              className={cn(
                "focus-visible:ring-ring/50 cursor-pointer truncate rounded text-left text-[13px] font-medium text-zinc-900 outline-none focus-visible:ring-3 dark:text-zinc-100",
                nameClassName,
              )}
            >
              {name}
            </button>
          </div>
          <DropdownMenu>
            <DropdownMenuTrigger
              onClick={(event) => event.stopPropagation()}
              render={
                <Button
                  variant="ghost"
                  size="icon"
                  aria-label={menuLabel}
                  className="text-muted-foreground size-7 shrink-0 rounded-md opacity-0 transition-opacity group-hover:opacity-100 focus-visible:opacity-100 data-popup-open:opacity-100"
                />
              }
            >
              <MoreHorizontal className="size-4" />
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-auto" onClick={(event) => event.stopPropagation()}>
              {menu}
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </td>
      {children}
    </tr>
  );
}

// `interactive`: holds its own control, so clicks don't open the row.
function TableCell({ interactive = false, children }: { interactive?: boolean; children: React.ReactNode }) {
  return (
    <td className={BODY_CELL}>
      {interactive ? (
        <span className="inline-flex max-w-full" onClick={(event) => event.stopPropagation()}>
          {children}
        </span>
      ) : (
        children
      )}
    </td>
  );
}

const EmptyValue = () => <span className="text-muted-foreground">—</span>;

// One truncated line; the full text is in the tooltip.
function TextValue({ value, title }: { value?: string | null; title?: string }) {
  if (!value) return <EmptyValue />;
  return (
    <span className="block max-w-56 truncate text-[13px]" title={title ?? value}>
      {value}
    </span>
  );
}

// The first two values, then "+n"; the full list is in the tooltip.
function ListValue({ values }: { values: string[] }) {
  if (values.length === 0) return <EmptyValue />;
  const extra = values.length - 2;
  return (
    <span className="flex max-w-72 items-center gap-1.5 text-[13px]" title={values.join(", ")}>
      <span className="truncate">{values.slice(0, 2).join(", ")}</span>
      {extra > 0 ? <span className="text-muted-foreground shrink-0 text-xs">+{extra}</span> : null}
    </span>
  );
}

export {
  EmptyValue,
  FilterMenu,
  ListValue,
  matchesPerson,
  SortMenu,
  sortRows,
  StatusMenu,
  TableCell,
  TableRow,
  TableShell,
  TextValue,
};
export type { PersonFilter, TableSort };

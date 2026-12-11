"use client";

import {
  ArrowRight,
  ExternalLink,
  Pencil,
  Plus,
  Signpost,
  Trash2,
} from "lucide-react";
import { useRouter } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { useDeferredValue, useId, useMemo, useOptimistic, useState, useTransition } from "react";
import { toast } from "sonner";

import {
  createRedirect,
  deleteRedirect,
  deleteRedirects,
  updateRedirect,
  updateRedirects,
  type RedirectInput,
} from "@/app/[locale]/(frontend)/dashboard/seo/redirects/actions";
import { BulkActions, useRowSelection } from "@/components/dashboard/bulk-actions";
import {
  FilterMenu,
  SortMenu,
  sortRows,
  StatusMenu,
  TableCell,
  TableRow,
  TableShell,
  type TableSort,
} from "@/components/dashboard/table-shell";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { DropdownMenuItem, DropdownMenuSeparator } from "@/components/ui/dropdown-menu";
import { Field, FieldDescription, FieldLabel } from "@/components/ui/field";
import {
  InputGroup,
  InputGroupAddon,
  InputGroupInput,
  InputGroupText,
} from "@/components/ui/input-group";
import { Switch } from "@/components/ui/switch";
import { isAbsoluteUrl, type RedirectStatusCode } from "@/lib/seo/redirects";
import { cn } from "@/lib/utils";

// ---------------------------------------------------------------------------
// Redirect manager (Dashboard → SEO → Redirects)
// ---------------------------------------------------------------------------
//
// The rules in the dashboard's shared table: source → destination, type and an
// on/off switch that applies right away. A row click opens the edit dialog,
// shared with "Add redirect"; deleting one rule asks in a second dialog. Every
// change goes through the redirects server actions, then refreshes the
// server-rendered list.

export type RedirectRow = RedirectInput & { id: number };

const emptyRule: RedirectInput = { from: "", to: "", statusCode: "301", enabled: true };

// ---------------------------------------------------------------------------

function RedirectDialog({
  open,
  onOpenChange,
  rule,
  siteHost,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** The rule being edited; omitted when adding. */
  rule?: RedirectRow;
  siteHost: string;
}) {
  const t = useTranslations("Seo.redirects");
  const router = useRouter();
  const id = useId();
  const [draft, setDraft] = useState<RedirectInput>(rule ?? emptyRule);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setBusy(true);
    setError(null);
    const result = rule ? await updateRedirect(rule.id, draft) : await createRedirect(draft);
    setBusy(false);
    if (!result.success) {
      setError(result.error);
      return;
    }
    onOpenChange(false);
    toast.success(rule ? t("updated") : t("created"), { description: `${draft.from} → ${draft.to}` });
    router.refresh();
  };

  const types: { value: RedirectStatusCode; label: string; hint: string }[] = [
    { value: "301", label: t("permanent"), hint: t("permanentHint") },
    { value: "302", label: t("temporary"), hint: t("temporaryHint") },
  ];

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <form onSubmit={handleSubmit} noValidate className="flex flex-col gap-5">
          <DialogHeader>
            <DialogTitle className="text-lg">{rule ? t("editTitle") : t("newTitle")}</DialogTitle>
            <DialogDescription>{t("dialogDescription")}</DialogDescription>
          </DialogHeader>

          <Field>
            <FieldLabel htmlFor={`${id}-from`}>{t("from")}</FieldLabel>
            <InputGroup>
              <InputGroupAddon>
                <InputGroupText className="font-mono text-xs">{siteHost}</InputGroupText>
              </InputGroupAddon>
              <InputGroupInput
                id={`${id}-from`}
                autoFocus
                className="font-mono"
                placeholder={t("fromPlaceholder")}
                value={draft.from}
                onChange={(event) => setDraft({ ...draft, from: event.target.value })}
              />
            </InputGroup>
            <FieldDescription>{t("fromHelp")}</FieldDescription>
          </Field>

          <Field>
            <FieldLabel htmlFor={`${id}-to`}>{t("to")}</FieldLabel>
            <InputGroup>
              <InputGroupAddon>
                <ArrowRight aria-hidden="true" />
              </InputGroupAddon>
              <InputGroupInput
                id={`${id}-to`}
                className="font-mono"
                placeholder={t("toPlaceholder")}
                value={draft.to}
                onChange={(event) => setDraft({ ...draft, to: event.target.value })}
              />
            </InputGroup>
            <FieldDescription>{t("toHelp")}</FieldDescription>
          </Field>

          <fieldset className="flex flex-col gap-2">
            <legend className="mb-2 text-sm font-medium">{t("type")}</legend>
            <div role="radiogroup" className="grid gap-2 sm:grid-cols-2">
              {types.map((type) => {
                const selected = draft.statusCode === type.value;
                return (
                  <button
                    key={type.value}
                    type="button"
                    role="radio"
                    aria-checked={selected}
                    onClick={() => setDraft({ ...draft, statusCode: type.value })}
                    className={cn(
                      "flex flex-col gap-1 rounded-lg border p-3 text-left transition-colors outline-none focus-visible:ring-3 focus-visible:ring-ring/50",
                      selected
                        ? "border-primary bg-primary/5 ring-1 ring-primary"
                        : "hover:bg-muted/50",
                    )}
                  >
                    <span className="text-sm font-medium">{type.label}</span>
                    <span className="text-xs text-muted-foreground">{type.hint}</span>
                  </button>
                );
              })}
            </div>
          </fieldset>

          <label className="flex items-start justify-between gap-4 rounded-lg border p-3">
            <span className="flex flex-col gap-0.5">
              <span className="text-sm font-medium">{t("enabled")}</span>
              <span className="text-xs text-muted-foreground">{t("activeHint")}</span>
            </span>
            <Switch
              checked={draft.enabled}
              onCheckedChange={(enabled) => setDraft({ ...draft, enabled })}
            />
          </label>

          {(draft.from || draft.to) && (
            <div className="flex flex-col gap-1.5 rounded-lg bg-muted/60 p-3">
              <span className="text-xs font-medium text-muted-foreground">{t("preview")}</span>
              <div className="flex flex-wrap items-center gap-2 font-mono text-xs">
                <span className="break-all">
                  {siteHost}
                  {draft.from.startsWith("/") ? draft.from : `/${draft.from}`}
                </span>
                <Badge variant="secondary" className="font-mono">
                  {draft.statusCode}
                </Badge>
                <ArrowRight className="size-3.5 text-muted-foreground" aria-hidden="true" />
                <span className="break-all">{draft.to || "…"}</span>
              </div>
            </div>
          )}

          {error && <p className="text-sm text-destructive">{error}</p>}

          <DialogFooter>
            <DialogClose render={<Button type="button" variant="outline" />}>{t("cancel")}</DialogClose>
            <Button type="submit" loading={busy} loadingText={rule ? t("save") : t("adding")}>
              {rule ? t("save") : t("add")}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

// ---------------------------------------------------------------------------

function DeleteDialog({
  rule,
  onOpenChange,
}: {
  rule: RedirectRow | null;
  onOpenChange: (open: boolean) => void;
}) {
  const t = useTranslations("Seo.redirects");
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const confirm = async () => {
    if (!rule) return;
    setBusy(true);
    setError(null);
    const result = await deleteRedirect(rule.id);
    setBusy(false);
    if (!result.success) {
      setError(result.error);
      return;
    }
    onOpenChange(false);
    toast.success(t("deleted"), { description: rule.from });
    router.refresh();
  };

  return (
    <Dialog open={rule !== null} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{t("deleteTitle")}</DialogTitle>
          <DialogDescription>
            {t("deleteDescription", { from: rule?.from ?? "" })}
          </DialogDescription>
        </DialogHeader>
        {error && <p className="text-sm text-destructive">{error}</p>}
        <DialogFooter>
          <DialogClose render={<Button type="button" variant="outline" />}>{t("cancel")}</DialogClose>
          <Button
            type="button"
            variant="destructive"
            loading={busy}
            loadingText={t("deleting")}
            onClick={confirm}
          >
            <Trash2 aria-hidden="true" />
            {t("delete")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

// ---------------------------------------------------------------------------

function RedirectSwitch({ rule }: { rule: RedirectRow }) {
  const t = useTranslations("Seo.redirects");
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [enabled, setEnabled] = useOptimistic(rule.enabled);

  const toggle = (next: boolean) =>
    startTransition(async () => {
      setEnabled(next);
      const result = await updateRedirect(rule.id, {
        from: rule.from,
        to: rule.to,
        statusCode: rule.statusCode,
        enabled: next,
      });
      if (!result.success) toast.error(result.error);
      router.refresh();
    });

  return (
    <label className="inline-flex cursor-pointer items-center gap-2">
      <Switch checked={enabled} disabled={isPending} onCheckedChange={toggle} />
      <span className="text-[13px]">{enabled ? t("active") : t("paused")}</span>
    </label>
  );
}

// ---------------------------------------------------------------------------

const COLUMNS = [
  { key: "to", width: "min-w-80" },
  { key: "type", width: "min-w-44" },
  { key: "status", width: "min-w-36" },
] as const;

type ColumnKey = (typeof COLUMNS)[number]["key"];
type Sort = TableSort<ColumnKey | "name">;

// The Sort menu; the column headings offer the rest.
const SORT_PRESETS: { name: "from" | "to" | "status"; value: Sort }[] = [
  // The order they're loaded in.
  { name: "from", value: null },
  { name: "to", value: { key: "to", direction: "asc" } },
  { name: "status", value: { key: "status", direction: "asc" } },
];

const STATUSES = ["active", "paused"] as const;
const ALL_STATUSES: string[] = [...STATUSES];

const statusOf = (rule: RedirectRow) => (rule.enabled ? "active" : "paused");

export function RedirectManager({
  redirects,
  siteHost,
  isLoading = false,
}: {
  redirects: RedirectRow[];
  siteHost: string;
  isLoading?: boolean;
}) {
  const t = useTranslations("Seo.redirects");
  const tSeo = useTranslations("Seo");
  const locale = useLocale();

  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState(ALL_STATUSES);
  const [typeFilter, setTypeFilter] = useState<(string | number)[]>([]);
  const [sortBy, setSortBy] = useState<Sort>(null);
  const deferredSearchQuery = useDeferredValue(searchQuery);
  // `null` = closed; `{}` = adding; `{ rule }` = editing. Re-keyed per open
  // so the form starts from the rule each time.
  const [dialog, setDialog] = useState<{ rule?: RedirectRow; key: number } | null>(null);
  const [deleting, setDeleting] = useState<RedirectRow | null>(null);

  const openDialog = (rule?: RedirectRow) => setDialog({ rule, key: Date.now() });

  const types = [
    { value: "301", label: t("permanent") },
    { value: "302", label: t("temporary") },
  ];

  const visibleRedirects = useMemo(() => {
    const query = deferredSearchQuery.trim().toLowerCase();
    const filtered = redirects.filter(
      (rule) =>
        statusFilter.includes(statusOf(rule)) &&
        (typeFilter.length === 0 || typeFilter.includes(rule.statusCode)) &&
        (!query || rule.from.includes(query) || rule.to.toLowerCase().includes(query)),
    );
    const sortValue = (rule: RedirectRow, key: ColumnKey | "name") => {
      switch (key) {
        case "name":
          return rule.from;
        case "to":
          return rule.to;
        case "type":
          return rule.statusCode;
        case "status":
          return STATUSES.indexOf(statusOf(rule));
      }
    };
    return sortRows(filtered, sortBy, sortValue, (rule) => rule.from, locale);
  }, [deferredSearchQuery, locale, redirects, sortBy, statusFilter, typeFilter]);

  const selection = useRowSelection(visibleRedirects);

  const renderCell = (rule: RedirectRow, column: ColumnKey) => {
    switch (column) {
      case "to":
        return (
          <span className="flex max-w-96 items-center gap-2" title={rule.to}>
            <ArrowRight className="text-muted-foreground size-3.5 shrink-0" aria-hidden="true" />
            <span className="truncate font-mono text-xs">{rule.to}</span>
            {isAbsoluteUrl(rule.to) ? (
              <Badge variant="outline" className="shrink-0 font-normal">
                <ExternalLink aria-hidden="true" />
                {t("external")}
              </Badge>
            ) : null}
          </span>
        );
      case "type":
        return (
          <Badge
            variant="outline"
            className={
              rule.statusCode === "301"
                ? "border-emerald-300 text-emerald-700 dark:border-emerald-500/40 dark:text-emerald-400"
                : "border-amber-300 text-amber-700 dark:border-amber-500/40 dark:text-amber-400"
            }
          >
            {types.find((type) => type.value === rule.statusCode)?.label}
          </Badge>
        );
      case "status":
        return <RedirectSwitch rule={rule} />;
    }
  };

  return (
    <>
      <TableShell
        icon={Signpost}
        parent={{ label: tSeo("title"), href: "/dashboard/seo" }}
        title={t("title")}
        description={t("description")}
        action={
          <Button size="sm" className="h-9 rounded-lg px-4" disabled={isLoading} onClick={() => openDialog()}>
            <Plus className="mr-2 size-3.5" />
            {t("add")}
          </Button>
        }
        nameLabel={t("from")}
        columns={COLUMNS.map(({ key, width }) => ({ key, width, label: t(key), sortable: true }))}
        sort={sortBy}
        onSortChange={setSortBy}
        isLoading={isLoading}
        minWidth="min-w-[960px]"
        countLabel={t("count", { count: visibleRedirects.length })}
        visibleCount={visibleRedirects.length}
        totalCount={redirects.length}
        searchLabel={t("searchPlaceholder")}
        searchQuery={searchQuery}
        onSearchQueryChange={setSearchQuery}
        menus={
          <>
            <StatusMenu
              choices={STATUSES.map((status) => ({ value: status, label: t(status) }))}
              selected={statusFilter}
              onChange={setStatusFilter}
              disabled={isLoading}
            />
            <FilterMenu
              activeCount={typeFilter.length}
              disabled={isLoading}
              groups={[{ label: t("type"), choices: types, selected: typeFilter, onChange: setTypeFilter }]}
            />
            <SortMenu
              choices={SORT_PRESETS.map(({ name, value }) => ({ value, label: t(`sort.${name}`) }))}
              value={sortBy}
              onChange={setSortBy}
              disabled={isLoading}
            />
          </>
        }
        hasControlsApplied={
          searchQuery.length > 0 ||
          typeFilter.length > 0 ||
          sortBy !== null ||
          statusFilter.length !== ALL_STATUSES.length
        }
        onReset={() => {
          setSearchQuery("");
          setStatusFilter(ALL_STATUSES);
          setTypeFilter([]);
          setSortBy(null);
        }}
        selection={{
          selectedCount: selection.selectedRows.length,
          allSelected: selection.allSelected,
          onToggleAll: selection.toggleAll,
          actions: (
            <BulkActions
              rows={selection.selectedRows.map((rule) => ({ id: rule.id, name: rule.from }))}
              itemsLabel={(count) => t("count", { count })}
              fields={[
                {
                  key: "status",
                  type: "select",
                  label: t("status"),
                  hint: t("activeHint"),
                  options: STATUSES.map((status) => ({ value: status, label: t(status) })),
                },
                { key: "statusCode", type: "select", label: t("type"), options: types },
              ]}
              onEdit={updateRedirects}
              onDelete={deleteRedirects}
              onSelect={selection.select}
            />
          ),
        }}
        emptyTitle={t("emptyTitle")}
        emptyBody={t("emptyDescription")}
        filteredTitle={t("noResults")}
      >
        {visibleRedirects.map((rule) => (
          <TableRow
            key={rule.id}
            name={rule.from}
            media={null}
            nameClassName="max-w-56 font-mono text-xs sm:max-w-80"
            selection={{ selected: selection.isSelected(rule.id), onToggle: () => selection.toggle(rule.id) }}
            onOpen={() => openDialog(rule)}
            menuLabel={t("openMenu")}
            menu={
              <>
                <DropdownMenuItem onClick={() => openDialog(rule)}>
                  <Pencil />
                  {t("edit")}
                </DropdownMenuItem>
                <DropdownMenuItem onClick={() => window.open(rule.from, "_blank", "noopener")}>
                  <ExternalLink />
                  {t("testOld")}
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem variant="destructive" onClick={() => setDeleting(rule)}>
                  <Trash2 />
                  {t("delete")}
                </DropdownMenuItem>
              </>
            }
          >
            {COLUMNS.map(({ key }) => (
              <TableCell key={key} interactive={key === "status"}>
                {renderCell(rule, key)}
              </TableCell>
            ))}
          </TableRow>
        ))}
      </TableShell>

      {dialog && (
        <RedirectDialog
          key={dialog.key}
          open
          onOpenChange={(open) => !open && setDialog(null)}
          rule={dialog.rule}
          siteHost={siteHost}
        />
      )}
      <DeleteDialog rule={deleting} onOpenChange={(open) => !open && setDeleting(null)} />
    </>
  );
}

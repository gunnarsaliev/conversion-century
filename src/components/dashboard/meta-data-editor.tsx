"use client";

import {
  AlertTriangle,
  BookOpen,
  Briefcase,
  CalendarDays,
  Building2,
  ExternalLink,
  FileText,
  Lightbulb,
  Newspaper,
  Pencil,
  RotateCcw,
  Trophy,
  X,
  type LucideIcon,
} from "lucide-react";
import { useRouter } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { useDeferredValue, useId, useMemo, useState } from "react";
import { toast } from "sonner";

import {
  saveMeta,
  type MetaTarget,
} from "@/app/[locale]/(frontend)/dashboard/seo/meta-data/actions";
import { SerpPreview } from "@/components/dashboard/serp-preview";
import {
  FilterMenu,
  SortMenu,
  sortRows,
  StatusMenu,
  TableCell,
  TableRow,
  TableShell,
  type TableSort,
  TextValue,
} from "@/components/dashboard/table-shell";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { DropdownMenuItem } from "@/components/ui/dropdown-menu";
import { Field, FieldDescription, FieldLabel } from "@/components/ui/field";
import {
  InputGroup,
  InputGroupAddon,
  InputGroupInput,
  InputGroupText,
  InputGroupTextarea,
} from "@/components/ui/input-group";
import {
  Sheet,
  SheetClose,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { META_DESCRIPTION_MAX, META_TITLE_MAX } from "@/lib/seo/collection-meta";
import { cn } from "@/lib/utils";

// ---------------------------------------------------------------------------
// Meta data editor (Dashboard → SEO → Meta data)
// ---------------------------------------------------------------------------
//
// Every page in the dashboard's shared table, static pages first, then each
// collection. Rows show what search engines get for that page in the preview
// language: the saved value, else the fallback. A row click opens a sheet with
// both languages, live length counters and a search-result preview. Empty
// fields mean "use the default", shown as the placeholder.

type Locale = "en" | "bg";
type Pair = { title: string; description: string };

export type MetaEntry = {
  id: string;
  target: MetaTarget;
  label: string;
  href: Record<Locale, string>;
  values: Record<Locale, Pair>;
  /** The fallback used when a field is empty; no description = generic hint. */
  placeholders: Record<Locale, { title: string; description?: string }>;
};

export type MetaGroup = {
  slug: string;
  label: string;
  entries: MetaEntry[];
};

const LOCALES: Locale[] = ["en", "bg"];

const GROUP_ICONS: Record<string, LucideIcon> = {
  pages: FileText,
  blog: Newspaper,
  "case-studies": Trophy,
  industries: Building2,
  events: CalendarDays,
  services: Briefcase,
  solutions: Lightbulb,
  docs: BookOpen,
};

const isCustom = (pair: Pair) => Boolean(pair.title || pair.description);

// What a page actually ends up with in a locale.
const effective = (entry: MetaEntry, values: Record<Locale, Pair>, locale: Locale) => ({
  title: values[locale].title || entry.placeholders[locale].title,
  description: values[locale].description || entry.placeholders[locale].description || "",
});

const hasIssue = (entry: MetaEntry, values: Record<Locale, Pair>) =>
  LOCALES.some((locale) => {
    const { title, description } = effective(entry, values, locale);
    return title.length > META_TITLE_MAX || description.length > META_DESCRIPTION_MAX;
  });

function Counter({ length, max }: { length: number; max: number }) {
  return (
    <InputGroupText
      className={cn(
        "text-xs tabular-nums",
        length > max ? "text-amber-600 dark:text-amber-400" : "text-muted-foreground",
      )}
    >
      {length}/{max}
    </InputGroupText>
  );
}

// ---------------------------------------------------------------------------

function MetaEditSheet({
  entry,
  open,
  onOpenChange,
  saved,
  onSaved,
  initialLocale,
  siteUrl,
  siteName,
}: {
  entry: MetaEntry;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  saved: Record<Locale, Pair>;
  onSaved: (values: Record<Locale, Pair>) => void;
  initialLocale: Locale;
  siteUrl: string;
  siteName: string;
}) {
  const t = useTranslations("Seo.metaData");
  const router = useRouter();
  const fieldId = useId();
  const [values, setValues] = useState(saved);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const isDirty = LOCALES.some(
    (locale) =>
      values[locale].title !== saved[locale].title ||
      values[locale].description !== saved[locale].description,
  );

  const change = (locale: Locale, field: keyof Pair, value: string) =>
    setValues((current) => ({ ...current, [locale]: { ...current[locale], [field]: value } }));

  const save = async (next: Record<Locale, Pair>) => {
    setError(null);
    setIsSaving(true);
    const result = await saveMeta(entry.target, next);
    setIsSaving(false);
    if (!result.success) {
      setError(result.error);
      return;
    }
    onSaved(next);
    onOpenChange(false);
    toast.success(t("saved"), { description: entry.label });
    router.refresh();
  };

  const empty = { title: "", description: "" };

  return (
    <Sheet
      open={open}
      onOpenChange={(next) => {
        onOpenChange(next);
        // Reopening starts from what is saved, not an abandoned draft.
        if (!next) {
          setValues(saved);
          setError(null);
        }
      }}
    >
      <SheetContent showCloseButton={false} className="w-full gap-0 sm:max-w-xl!">
        <SheetHeader className="flex-row items-start justify-between gap-4 border-b p-5">
          <div className="min-w-0">
            <SheetTitle className="text-lg">{t("editTitle")}</SheetTitle>
            <SheetDescription className="truncate">
              {entry.label} · <span className="font-mono text-xs">{entry.href.en}</span>
            </SheetDescription>
          </div>
          <SheetClose render={<Button size="icon" variant="secondary" />}>
            <X />
            <span className="sr-only">{t("cancel")}</span>
          </SheetClose>
        </SheetHeader>

        <div className="no-scrollbar min-h-0 flex-1 overflow-auto p-5">
          <Tabs defaultValue={initialLocale}>
            <TabsList className="w-full">
              {LOCALES.map((locale) => (
                <TabsTrigger key={locale} value={locale}>
                  {t(`locales.${locale}`)}
                  {isCustom(values[locale]) && (
                    <span className="size-1.5 rounded-full bg-primary" aria-hidden="true" />
                  )}
                </TabsTrigger>
              ))}
            </TabsList>

            {LOCALES.map((locale) => {
              const placeholder = entry.placeholders[locale];
              const shown = effective(entry, values, locale);
              return (
                <TabsContent key={locale} value={locale} className="flex flex-col gap-6 pt-5">
                  <Field>
                    <FieldLabel htmlFor={`${fieldId}-${locale}-title`}>{t("metaTitle")}</FieldLabel>
                    <InputGroup>
                      <InputGroupInput
                        id={`${fieldId}-${locale}-title`}
                        value={values[locale].title}
                        placeholder={placeholder.title}
                        onChange={(event) => change(locale, "title", event.target.value)}
                      />
                      <InputGroupAddon align="inline-end">
                        <Counter length={shown.title.length} max={META_TITLE_MAX} />
                      </InputGroupAddon>
                    </InputGroup>
                    {shown.title.length > META_TITLE_MAX ? (
                      <FieldDescription className="text-amber-600 dark:text-amber-400">
                        {t("tooLong", { max: META_TITLE_MAX })}
                      </FieldDescription>
                    ) : (
                      !values[locale].title && <FieldDescription>{t("usingDefault")}</FieldDescription>
                    )}
                  </Field>

                  <Field>
                    <FieldLabel htmlFor={`${fieldId}-${locale}-description`}>
                      {t("metaDescription")}
                    </FieldLabel>
                    <InputGroup>
                      <InputGroupTextarea
                        id={`${fieldId}-${locale}-description`}
                        rows={4}
                        value={values[locale].description}
                        placeholder={placeholder.description ?? t("fallbackDescription")}
                        onChange={(event) => change(locale, "description", event.target.value)}
                      />
                      <InputGroupAddon align="block-end" className="justify-end">
                        <Counter length={shown.description.length} max={META_DESCRIPTION_MAX} />
                      </InputGroupAddon>
                    </InputGroup>
                    {shown.description.length > META_DESCRIPTION_MAX ? (
                      <FieldDescription className="text-amber-600 dark:text-amber-400">
                        {t("tooLong", { max: META_DESCRIPTION_MAX })}
                      </FieldDescription>
                    ) : (
                      !values[locale].description && (
                        <FieldDescription>{t("usingDefault")}</FieldDescription>
                      )
                    )}
                  </Field>

                  <section className="flex flex-col gap-2">
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="text-sm font-medium">{t("preview")}</h3>
                      <a
                        href={entry.href[locale]}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground"
                      >
                        <ExternalLink className="size-3" aria-hidden="true" />
                        {t("view")}
                      </a>
                    </div>
                    <SerpPreview
                      title={shown.title}
                      description={shown.description}
                      url={`${siteUrl}${entry.href[locale]}`}
                      siteName={siteName}
                    />
                    <p className="text-xs text-muted-foreground">{t("previewHint")}</p>
                  </section>
                </TabsContent>
              );
            })}
          </Tabs>
        </div>

        <SheetFooter className="border-t p-5">
          {error && <p className="text-sm text-destructive">{error}</p>}
          <div className="flex flex-wrap items-center gap-2">
            <Button
              type="button"
              variant="ghost"
              disabled={isSaving || LOCALES.every((locale) => !isCustom(saved[locale]))}
              onClick={() => save({ en: empty, bg: empty })}
            >
              <RotateCcw className="size-3.5" aria-hidden="true" />
              {t("reset")}
            </Button>
            <div className="ml-auto flex gap-2">
              <SheetClose render={<Button type="button" variant="outline" />}>{t("cancel")}</SheetClose>
              <Button
                type="button"
                disabled={!isDirty}
                loading={isSaving}
                loadingText={t("saving")}
                onClick={() => save(values)}
              >
                {t("save")}
              </Button>
            </div>
          </div>
        </SheetFooter>
      </SheetContent>
    </Sheet>
  );
}

// ---------------------------------------------------------------------------

const COLUMNS = [
  { key: "type", width: "min-w-36" },
  { key: "status", width: "min-w-52" },
  { key: "metaTitle", width: "min-w-80" },
  { key: "metaDescription", width: "min-w-96" },
  { key: "url", width: "min-w-64" },
] as const;

type ColumnKey = (typeof COLUMNS)[number]["key"];
type Sort = TableSort<ColumnKey | "name">;

// The Sort menu; the column headings offer the rest.
const SORT_PRESETS: { name: "default" | "name" | "status" | "titleLength"; value: Sort }[] = [
  { name: "default", value: null },
  { name: "name", value: { key: "name", direction: "asc" } },
  { name: "status", value: { key: "status", direction: "asc" } },
  { name: "titleLength", value: { key: "metaTitle", direction: "desc" } },
];

const STATUSES = ["custom", "default"] as const;
const ALL_STATUSES: string[] = [...STATUSES];

const statusOf = (values: Record<Locale, Pair>, locale: Locale) => (isCustom(values[locale]) ? "custom" : "default");

// Text with its length; amber when search engines may cut it off.
function LengthValue({ text, max, fallback }: { text: string; max: number; fallback?: string }) {
  if (!text) return <span className="text-muted-foreground text-[13px] italic">{fallback ?? "—"}</span>;
  return (
    <span className="flex max-w-96 items-center gap-2 text-[13px]" title={text}>
      <span className="truncate">{text}</span>
      <span
        className={cn(
          "ml-auto shrink-0 text-xs tabular-nums",
          text.length > max ? "text-amber-600 dark:text-amber-400" : "text-muted-foreground",
        )}
      >
        {text.length}/{max}
      </span>
    </span>
  );
}

export function MetaDataEditor({
  groups,
  siteUrl,
  siteName,
  isLoading = false,
}: {
  groups: MetaGroup[];
  siteUrl: string;
  siteName: string;
  isLoading?: boolean;
}) {
  const t = useTranslations("Seo.metaData");
  const tSeo = useTranslations("Seo");
  const dashboardLocale = useLocale();

  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState(ALL_STATUSES);
  const [typeFilter, setTypeFilter] = useState<(string | number)[]>([]);
  const [lengthFilter, setLengthFilter] = useState<(string | number)[]>([]);
  const [sortBy, setSortBy] = useState<Sort>(null);
  const deferredSearchQuery = useDeferredValue(searchQuery);
  // The language the rows show.
  const [locale, setLocale] = useState<Locale>("en");
  // What was saved since the page loaded, so rows and filters reflect it
  // right away (the server refresh follows).
  const [saved, setSaved] = useState<Record<string, Record<Locale, Pair>>>({});
  // The last opened page stays rendered while its sheet closes.
  const [editId, setEditId] = useState<string | null>(null);
  const [editOpen, setEditOpen] = useState(false);

  const entries = useMemo(
    () =>
      groups.flatMap((group) =>
        group.entries.map((entry) => ({ ...entry, group: group.slug, values: saved[entry.id] ?? entry.values })),
      ),
    [groups, saved],
  );
  const editEntry = entries.find((entry) => entry.id === editId);

  const visibleEntries = useMemo(() => {
    const query = deferredSearchQuery.trim().toLowerCase();
    const filtered = entries.filter((entry) => {
      if (!statusFilter.includes(statusOf(entry.values, locale))) return false;
      if (typeFilter.length > 0 && !typeFilter.includes(entry.group)) return false;
      if (lengthFilter.length > 0 && !hasIssue(entry, entry.values)) return false;
      if (!query) return true;
      const shown = effective(entry, entry.values, locale);
      return [entry.label, entry.href.en, entry.href.bg, shown.title, shown.description].some((text) =>
        text.toLowerCase().includes(query),
      );
    });

    const sortValue = (entry: (typeof entries)[number], key: ColumnKey | "name") => {
      switch (key) {
        case "name":
          return entry.label;
        case "type":
          return groups.findIndex((group) => group.slug === entry.group);
        case "status":
          return (STATUSES as readonly string[]).indexOf(statusOf(entry.values, locale));
        // By length: that's what these two columns are checked for.
        case "metaTitle":
          return effective(entry, entry.values, locale).title.length || null;
        case "metaDescription":
          return effective(entry, entry.values, locale).description.length || null;
        case "url":
          return entry.href[locale];
      }
    };
    return sortRows(filtered, sortBy, sortValue, (entry) => entry.label, dashboardLocale);
  }, [dashboardLocale, deferredSearchQuery, entries, groups, lengthFilter, locale, sortBy, statusFilter, typeFilter]);

  const activeFilterCount = typeFilter.length + lengthFilter.length;

  const openEntry = (id: string) => {
    setEditId(id);
    setEditOpen(true);
  };

  const renderCell = (entry: (typeof entries)[number], column: ColumnKey) => {
    const shown = effective(entry, entry.values, locale);
    switch (column) {
      case "type":
        return <TextValue value={groups.find((group) => group.slug === entry.group)?.label} />;
      case "status":
        return (
          <span className="flex items-center gap-1.5">
            <Badge variant={isCustom(entry.values[locale]) ? "default" : "outline"} className="font-normal">
              {t(statusOf(entry.values, locale))}
            </Badge>
            {hasIssue(entry, entry.values) ? (
              <Badge
                variant="outline"
                className="border-amber-300 font-normal text-amber-700 dark:border-amber-500/40 dark:text-amber-400"
              >
                <AlertTriangle aria-hidden="true" />
                {t("tooLongShort")}
              </Badge>
            ) : null}
          </span>
        );
      case "metaTitle":
        return <LengthValue text={shown.title} max={META_TITLE_MAX} />;
      case "metaDescription":
        return (
          <LengthValue text={shown.description} max={META_DESCRIPTION_MAX} fallback={t("fallbackDescription")} />
        );
      case "url":
        return (
          <span className="block max-w-72 truncate font-mono text-xs" title={entry.href[locale]}>
            {entry.href[locale]}
          </span>
        );
    }
  };

  return (
    <>
      <TableShell
        icon={FileText}
        parent={{ label: tSeo("title"), href: "/dashboard/seo" }}
        title={t("title")}
        description={t("description")}
        action={
          <div className="flex shrink-0 items-center gap-2">
            <span className="text-muted-foreground hidden text-xs sm:inline">{t("previewLanguage")}</span>
            <ToggleGroup
              aria-label={t("previewLanguage")}
              variant="outline"
              size="sm"
              spacing={0}
              disabled={isLoading}
              value={[locale]}
              onValueChange={(value) => value[0] && setLocale(value[0] as Locale)}
            >
              {LOCALES.map((value) => (
                <ToggleGroupItem key={value} value={value} className="px-3 uppercase">
                  {value}
                </ToggleGroupItem>
              ))}
            </ToggleGroup>
          </div>
        }
        nameLabel={t("columns.name")}
        columns={COLUMNS.map(({ key, width }) => ({ key, width, label: t(`columns.${key}`), sortable: true }))}
        sort={sortBy}
        onSortChange={setSortBy}
        isLoading={isLoading}
        countLabel={t("visibleCount", { count: visibleEntries.length })}
        visibleCount={visibleEntries.length}
        totalCount={entries.length}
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
              activeCount={activeFilterCount}
              disabled={isLoading}
              groups={[
                {
                  label: t("columns.type"),
                  choices: groups.map((group) => ({ value: group.slug, label: group.label })),
                  selected: typeFilter,
                  onChange: setTypeFilter,
                },
                {
                  label: t("lengthFilter"),
                  choices: [{ value: "issues", label: t("filters.issues") }],
                  selected: lengthFilter,
                  onChange: setLengthFilter,
                },
              ]}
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
          activeFilterCount > 0 ||
          sortBy !== null ||
          statusFilter.length !== ALL_STATUSES.length
        }
        onReset={() => {
          setSearchQuery("");
          setStatusFilter(ALL_STATUSES);
          setTypeFilter([]);
          setLengthFilter([]);
          setSortBy(null);
        }}
        emptyTitle={t("empty")}
        emptyBody={t("emptyBody")}
        filteredTitle={t("noResults")}
      >
        {visibleEntries.map((entry) => {
          const Icon = GROUP_ICONS[entry.group] ?? FileText;
          return (
            <TableRow
              key={entry.id}
              name={entry.label}
              nameClassName="max-w-56"
              media={
                <span className="text-muted-foreground flex size-7 shrink-0 items-center justify-center rounded border">
                  <Icon className="size-3.5" aria-hidden="true" />
                </span>
              }
              onOpen={() => openEntry(entry.id)}
              menuLabel={t("rowActions")}
              menu={
                <>
                  <DropdownMenuItem onClick={() => openEntry(entry.id)}>
                    <Pencil />
                    {t("edit")}
                  </DropdownMenuItem>
                  <DropdownMenuItem onClick={() => window.open(entry.href[locale], "_blank", "noopener")}>
                    <ExternalLink />
                    {t("view")}
                  </DropdownMenuItem>
                </>
              }
            >
              {COLUMNS.map(({ key }) => (
                <TableCell key={key}>{renderCell(entry, key)}</TableCell>
              ))}
            </TableRow>
          );
        })}
      </TableShell>

      {/* Keyed: the sheet keeps its draft and language while mounted. */}
      {editEntry ? (
        <MetaEditSheet
          key={`${editEntry.id}-${locale}`}
          entry={editEntry}
          open={editOpen}
          onOpenChange={setEditOpen}
          saved={editEntry.values}
          onSaved={(values) => setSaved((current) => ({ ...current, [editEntry.id]: values }))}
          initialLocale={locale}
          siteUrl={siteUrl}
          siteName={siteName}
        />
      ) : null}
    </>
  );
}

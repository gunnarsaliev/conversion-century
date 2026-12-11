"use client";

import { Download, Eye, ImageIcon, ImageOff, Link2 } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useLocale, useTranslations } from "next-intl";
import { useDeferredValue, useMemo, useState } from "react";
import { toast } from "sonner";

import { BulkActions, useRowSelection } from "@/components/dashboard/bulk-actions";
import { MediaUploadDrawer } from "@/components/dashboard/media-upload-drawer";
import {
  EmptyValue,
  FilterMenu,
  SortMenu,
  sortRows,
  TableCell,
  TableRow,
  TableShell,
  type TableSort,
  TextValue,
} from "@/components/dashboard/table-shell";
import { Button, buttonVariants } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { DropdownMenuItem, DropdownMenuSeparator } from "@/components/ui/dropdown-menu";
import { toDateInputValue } from "@/lib/celebrations";
import { formatDashboardDate } from "@/lib/dashboard-locale-shared";
import type { MediaFile, MediaTableItem } from "@/lib/media-files";
import { cn } from "@/lib/utils";

// ---------------------------------------------------------------------------
// Media table — /dashboard/media (every image) and /dashboard/media/logos
// ---------------------------------------------------------------------------
//
// Filterable, sortable table of images. A row click opens a large preview with
// the downloads. Selected rows can be downloaded together; there's no edit or
// delete here, since the images are in use across the public website.
//
// Downloads go through /dashboard/media/download so cross-origin R2 files
// are saved as attachments rather than opened in a new tab.

const SECTIONS = [
  { key: "all", href: "/dashboard/media" },
  { key: "logos", href: "/dashboard/media/logos" },
] as const;

type Section = (typeof SECTIONS)[number]["key"];

const COLUMNS = [
  { key: "type", width: "min-w-28" },
  { key: "dimensions", width: "min-w-36" },
  { key: "size", width: "min-w-28" },
  { key: "alt", width: "min-w-64" },
  { key: "added", width: "min-w-36" },
] as const;

type ColumnKey = (typeof COLUMNS)[number]["key"];
type SortKey = ColumnKey | "name";
type Sort = TableSort<SortKey>;

// The Sort menu; the column headings offer the rest. Media comes in newest
// first, logos by client name.
const SORT_PRESETS: Record<Section, { name: "newest" | "oldest" | "name" | "largest"; value: Sort }[]> = {
  all: [
    { name: "newest", value: null },
    { name: "oldest", value: { key: "added", direction: "asc" } },
    { name: "name", value: { key: "name", direction: "asc" } },
    { name: "largest", value: { key: "size", direction: "desc" } },
  ],
  logos: [
    { name: "name", value: null },
    { name: "newest", value: { key: "added", direction: "desc" } },
    { name: "oldest", value: { key: "added", direction: "asc" } },
    { name: "largest", value: { key: "size", direction: "desc" } },
  ],
};

const formatBytes = (bytes: number | null) => {
  if (!bytes) return null;
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
};

const formatDimensions = (file?: MediaFile) => (file?.width && file.height ? `${file.width} × ${file.height}` : null);

const originalOf = (item: MediaTableItem) => item.files.find((file) => file.size === "original");

// "image/svg+xml" → "SVG"
const typeOf = (item: MediaTableItem) => (item.mimeType?.split("/")[1]?.split("+")[0] ?? "").toUpperCase();

const downloadHref = (item: MediaTableItem, file: MediaFile) =>
  `/dashboard/media/download?id=${item.id}&size=${file.size}`;

// One file after another: browsers drop downloads that start all at once.
async function downloadAll(items: MediaTableItem[]) {
  for (const item of items) {
    const original = originalOf(item);
    if (!original) continue;
    const link = document.createElement("a");
    link.href = downloadHref(item, original);
    link.download = original.filename;
    link.click();
    await new Promise((resolve) => setTimeout(resolve, 400));
  }
}

function MediaPreview({
  item,
  open,
  onOpenChange,
  onCopyLink,
}: {
  item: MediaTableItem;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onCopyLink: () => void;
}) {
  const t = useTranslations("Media.hub");
  const original = originalOf(item);
  const meta = [typeOf(item), formatDimensions(original), formatBytes(original?.filesize ?? null)].filter(Boolean);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-3xl">
        <DialogHeader className="min-w-0 pr-8">
          <DialogTitle className="truncate">{item.title}</DialogTitle>
          <DialogDescription>{meta.join(" · ")}</DialogDescription>
        </DialogHeader>
        <div className="bg-muted/40 relative h-[min(60vh,32rem)] overflow-hidden rounded-lg border">
          {original ? (
            <Image
              src={original.url}
              alt={item.alt ?? item.title}
              fill
              unoptimized
              sizes="(min-width: 640px) 48rem, 100vw"
              className="object-contain p-3"
            />
          ) : (
            <div className="text-muted-foreground flex size-full flex-col items-center justify-center gap-2">
              <ImageOff className="size-6" aria-hidden="true" />
              {t("unavailable")}
            </div>
          )}
        </div>
        {original ? (
          <div className="flex flex-wrap items-center gap-2">
            {item.files.map((file) => (
              <a
                key={file.size}
                href={downloadHref(item, file)}
                className={buttonVariants({ variant: file.size === "original" ? "default" : "outline", size: "sm" })}
              >
                <Download aria-hidden="true" />
                {t(`sizes.${file.size}`)}
                <span className="font-normal opacity-70">{formatDimensions(file)}</span>
              </a>
            ))}
            <Button variant="outline" size="sm" className="sm:ml-auto" onClick={onCopyLink}>
              <Link2 aria-hidden="true" />
              {t("copy")}
            </Button>
          </div>
        ) : null}
      </DialogContent>
    </Dialog>
  );
}

function MediaTable({
  section,
  items,
  isLoading = false,
}: {
  section: Section;
  items: MediaTableItem[];
  isLoading?: boolean;
}) {
  const t = useTranslations("Media");
  const locale = useLocale();

  const [searchQuery, setSearchQuery] = useState("");
  const [typeFilter, setTypeFilter] = useState<(string | number)[]>([]);
  const [altFilter, setAltFilter] = useState<(string | number)[]>([]);
  const [sortBy, setSortBy] = useState<Sort>(null);
  const deferredSearchQuery = useDeferredValue(searchQuery);
  // The last opened image stays rendered while its preview closes.
  const [preview, setPreview] = useState<MediaTableItem | null>(null);
  const [previewOpen, setPreviewOpen] = useState(false);
  const [isDownloading, setIsDownloading] = useState(false);

  const types = useMemo(
    () =>
      [...new Set(items.map(typeOf))]
        .filter(Boolean)
        .sort()
        .map((type) => ({ value: type, label: type })),
    [items],
  );

  const visibleItems = useMemo(() => {
    const query = deferredSearchQuery.trim().toLowerCase();
    const filtered = items.filter((item) => {
      if (typeFilter.length > 0 && !typeFilter.includes(typeOf(item))) return false;
      if (altFilter.length > 0 && item.alt) return false;
      return (
        !query ||
        [item.title, item.alt ?? "", ...item.files.map((file) => file.filename)].some((value) =>
          value.toLowerCase().includes(query),
        )
      );
    });

    const sortValue = (item: MediaTableItem, key: SortKey) => {
      const original = originalOf(item);
      switch (key) {
        case "name":
          return item.title;
        case "type":
          return typeOf(item);
        case "dimensions":
          return original?.width && original.height ? original.width * original.height : null;
        case "size":
          return original?.filesize;
        case "alt":
          return item.alt;
        case "added":
          return item.createdAt;
      }
    };
    return sortRows(filtered, sortBy, sortValue, (item) => item.title, locale);
  }, [altFilter, deferredSearchQuery, items, locale, sortBy, typeFilter]);

  const activeFilterCount = typeFilter.length + altFilter.length;
  const selection = useRowSelection(visibleItems);

  const copyLink = async (item: MediaTableItem) => {
    const original = originalOf(item);
    if (!original) return;
    try {
      await navigator.clipboard.writeText(new URL(original.url, window.location.href).href);
      toast.success(t("hub.copied"));
    } catch {
      toast.error(t("hub.copyFailed"));
    }
  };

  const openPreview = (item: MediaTableItem) => {
    setPreview(item);
    setPreviewOpen(true);
  };

  const renderCell = (item: MediaTableItem, column: ColumnKey) => {
    const original = originalOf(item);
    switch (column) {
      case "type":
        return <TextValue value={typeOf(item)} />;
      case "dimensions":
        return <TextValue value={formatDimensions(original)} />;
      case "size":
        return <TextValue value={formatBytes(original?.filesize ?? null)} />;
      case "alt":
        return item.alt ? (
          <span className="block max-w-80 truncate text-[13px]" title={item.alt}>
            {item.alt}
          </span>
        ) : (
          <EmptyValue />
        );
      case "added":
        return (
          <TextValue
            value={formatDashboardDate(toDateInputValue(item.createdAt), locale, { dateStyle: "medium", timeZone: "UTC" })}
          />
        );
    }
  };

  return (
    <>
      <TableShell
        icon={ImageIcon}
        title={t("title")}
        description={t(`pages.${section}.description`)}
        tabs={
          <nav aria-label={t("sections")} className="flex items-center gap-1">
            {SECTIONS.map(({ key, href }) => (
              <Link
                key={key}
                href={href}
                aria-current={key === section ? "page" : undefined}
                className={cn(
                  "text-muted-foreground hover:text-foreground rounded-md px-3 py-1.5 text-[13px] font-medium whitespace-nowrap",
                  key === section && "bg-muted text-foreground",
                )}
              >
                {t(`tabs.${key}`)}
              </Link>
            ))}
          </nav>
        }
        action={section === "all" && !isLoading ? <MediaUploadDrawer /> : null}
        nameLabel={t(section === "logos" ? "table.client" : "table.name")}
        columns={COLUMNS.map(({ key, width }) => ({ key, width, label: t(`table.columns.${key}`), sortable: true }))}
        sort={sortBy}
        onSortChange={setSortBy}
        isLoading={isLoading}
        countLabel={t("table.visibleCount", { count: visibleItems.length })}
        visibleCount={visibleItems.length}
        totalCount={items.length}
        searchLabel={t("hub.searchPlaceholder")}
        searchQuery={searchQuery}
        onSearchQueryChange={setSearchQuery}
        menus={
          <>
            <FilterMenu
              activeCount={activeFilterCount}
              disabled={isLoading}
              groups={[
                { label: t("table.columns.type"), choices: types, selected: typeFilter, onChange: setTypeFilter },
                {
                  label: t("table.columns.alt"),
                  choices: [{ value: "missing", label: t("table.missingAlt") }],
                  selected: altFilter,
                  onChange: setAltFilter,
                },
              ]}
            />
            <SortMenu
              choices={SORT_PRESETS[section].map(({ name, value }) => ({ value, label: t(`table.sort.${name}`) }))}
              value={sortBy}
              onChange={setSortBy}
              disabled={isLoading}
            />
          </>
        }
        hasControlsApplied={searchQuery.length > 0 || activeFilterCount > 0 || sortBy !== null}
        onReset={() => {
          setSearchQuery("");
          setTypeFilter([]);
          setAltFilter([]);
          setSortBy(null);
        }}
        selection={{
          selectedCount: selection.selectedRows.length,
          allSelected: selection.allSelected,
          onToggleAll: selection.toggleAll,
          actions: (
            <BulkActions
              rows={selection.selectedRows.map((item) => ({ id: item.id, name: item.title }))}
              itemsLabel={(count) => t("table.visibleCount", { count })}
              onSelect={selection.select}
            >
              <Button
                variant="outline"
                size="sm"
                className="h-8 rounded-md px-2.5"
                disabled={isDownloading}
                onClick={async () => {
                  setIsDownloading(true);
                  await downloadAll(selection.selectedRows);
                  setIsDownloading(false);
                }}
              >
                <Download className="mr-1 size-3.5" />
                {t("hub.download")}
              </Button>
            </BulkActions>
          ),
        }}
        emptyTitle={t("hub.empty")}
        emptyBody={t(`pages.${section}.empty`)}
        filteredTitle={t("hub.noMatches")}
      >
        {visibleItems.map((item) => {
          const original = originalOf(item);
          return (
            <TableRow
              key={item.id}
              name={item.title}
              media={
                <span className="bg-muted/40 text-muted-foreground flex h-8 w-11 shrink-0 items-center justify-center overflow-hidden rounded border">
                  {item.thumbnailUrl ? (
                    <Image
                      src={item.thumbnailUrl}
                      alt=""
                      width={88}
                      height={64}
                      unoptimized
                      className="size-full object-contain"
                    />
                  ) : (
                    <ImageOff className="size-3.5" aria-hidden="true" />
                  )}
                </span>
              }
              selection={{ selected: selection.isSelected(item.id), onToggle: () => selection.toggle(item.id) }}
              onOpen={() => openPreview(item)}
              menuLabel={t("table.rowActions")}
              menu={
                <>
                  <DropdownMenuItem onClick={() => openPreview(item)}>
                    <Eye />
                    {t("table.open")}
                  </DropdownMenuItem>
                  <DropdownMenuItem disabled={!original} onClick={() => copyLink(item)}>
                    <Link2 />
                    {t("hub.copy")}
                  </DropdownMenuItem>
                  {original ? <DropdownMenuSeparator /> : null}
                  {original
                    ? item.files.map((file) => (
                        <DropdownMenuItem key={file.size} render={<a href={downloadHref(item, file)} />}>
                          <Download />
                          <span className="flex-1">{t(`hub.sizes.${file.size}`)}</span>
                          <span className="text-muted-foreground text-xs">{formatDimensions(file)}</span>
                        </DropdownMenuItem>
                      ))
                    : null}
                </>
              }
            >
              {COLUMNS.map(({ key }) => (
                <TableCell key={key}>{renderCell(item, key)}</TableCell>
              ))}
            </TableRow>
          );
        })}
      </TableShell>

      {preview ? (
        <MediaPreview
          item={preview}
          open={previewOpen}
          onOpenChange={setPreviewOpen}
          onCopyLink={() => copyLink(preview)}
        />
      ) : null}
    </>
  );
}

export { MediaTable };

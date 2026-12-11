"use client";

import { Eye, Tag } from "lucide-react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { useDeferredValue, useMemo, useState, useTransition } from "react";
import { toast } from "sonner";

import { setServicePrices, updateServicePrices } from "@/app/[locale]/(frontend)/dashboard/pricelist/actions";
import { BulkActions, useRowSelection } from "@/components/dashboard/bulk-actions";
import { SortMenu, sortRows, TableCell, TableRow, TableShell, type TableSort } from "@/components/dashboard/table-shell";
import { Button } from "@/components/ui/button";
import { DropdownMenuItem } from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import type { RecordId } from "@/lib/bulk";

// ---------------------------------------------------------------------------
// Price list — each service's hourly rate, edited in place
// ---------------------------------------------------------------------------
//
// One input per service. Typed rates are drafts until "Save changes", because
// a new rate reprices every offer using the service; only changed ones are
// sent. A blank input clears the rate, and offers using that service then
// have no calculated price.

type PriceListService = {
  id: number;
  name: string;
  image?: string;
  price?: number;
};

type Sort = TableSort<"name" | "price">;

const SORT_PRESETS: { name: "name" | "highest" | "lowest"; value: Sort }[] = [
  // The order they're loaded in.
  { name: "name", value: null },
  { name: "highest", value: { key: "price", direction: "desc" } },
  { name: "lowest", value: { key: "price", direction: "asc" } },
];

// null = no rate; undefined = not a valid rate. Accepts a decimal comma.
function parseRate(text: string): number | null | undefined {
  const value = text.trim().replace(",", ".");
  if (value === "") return null;
  return /^\d+(\.\d+)?$/.test(value) ? Number(value) : undefined;
}

function PriceList({
  services,
  canEdit,
  isLoading = false,
}: {
  services: PriceListService[];
  canEdit: boolean;
  isLoading?: boolean;
}) {
  const t = useTranslations("PriceList");
  const locale = useLocale();
  const router = useRouter();

  const [searchQuery, setSearchQuery] = useState("");
  const [sortBy, setSortBy] = useState<Sort>(null);
  const deferredSearchQuery = useDeferredValue(searchQuery);
  // What was typed, per service id.
  const [drafts, setDrafts] = useState<Record<number, string>>({});
  const [isSaving, startSaving] = useTransition();

  const changed = services.flatMap((service) => {
    const draft = drafts[service.id];
    if (draft === undefined) return [];
    const price = parseRate(draft);
    return price === (service.price ?? null) ? [] : [{ id: service.id, price }];
  });
  const hasInvalid = changed.some(({ price }) => price === undefined);

  const visibleServices = useMemo(() => {
    const query = deferredSearchQuery.trim().toLowerCase();
    // Sorts by the saved rates, so a row doesn't move while it's edited.
    return sortRows(
      services.filter((service) => service.name.toLowerCase().includes(query)),
      sortBy,
      (service, key) => service[key],
      (service) => service.name,
      locale,
    );
  }, [deferredSearchQuery, locale, services, sortBy]);

  const selection = useRowSelection(visibleServices);

  const save = () => {
    if (changed.length === 0 || hasInvalid || isSaving) return;
    startSaving(async () => {
      const result = await updateServicePrices(changed.map(({ id, price }) => ({ id, price: price ?? null })));
      if (!result.success) {
        toast.error(result.error);
        return;
      }
      toast.success(t("saved"));
      // Together, so the inputs don't flash the old rates.
      startSaving(() => {
        setDrafts({});
        router.refresh();
      });
    });
  };

  const saveBulk = async (ids: RecordId[], changes: Record<string, unknown>) => {
    const result = await setServicePrices(ids, changes);
    if (result.success) {
      setDrafts((current) =>
        Object.fromEntries(
          Object.entries(current).filter(
            ([id]) => !ids.includes(Number(id)) || result.failedIds.includes(Number(id)),
          ),
        ),
      );
    }
    return result;
  };

  const openService = (id: number) => {
    if (changed.length > 0 && !window.confirm(t("confirmLeave"))) return;
    router.push(`/dashboard/services/${id}`);
  };

  return (
    <TableShell
      icon={Tag}
      title={t("title")}
      description={t("description")}
      action={
        isLoading ? null : !canEdit ? (
          <span className="text-muted-foreground text-[13px]">{t("adminOnly")}</span>
        ) : changed.length > 0 ? (
          <div className="flex shrink-0 items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              className="h-9 rounded-lg px-4"
              disabled={isSaving}
              onClick={() => setDrafts({})}
            >
              {t("reset")}
            </Button>
            <Button
              size="sm"
              className="h-9 rounded-lg px-4"
              disabled={hasInvalid}
              loading={isSaving}
              loadingText={t("saving")}
              onClick={save}
            >
              {t("save")} ({changed.length})
            </Button>
          </div>
        ) : null
      }
      nameLabel={t("service")}
      columns={[{ key: "price", label: t("rate"), width: "w-72 min-w-56", sortable: true }]}
      sort={sortBy}
      onSortChange={setSortBy}
      isLoading={isLoading}
      minWidth="min-w-[540px]"
      countLabel={t("visibleCount", { count: visibleServices.length })}
      visibleCount={visibleServices.length}
      totalCount={services.length}
      searchLabel={t("search")}
      searchQuery={searchQuery}
      onSearchQueryChange={setSearchQuery}
      menus={
        <SortMenu
          choices={SORT_PRESETS.map(({ name, value }) => ({ value, label: t(`sort.${name}`) }))}
          value={sortBy}
          onChange={setSortBy}
          disabled={isLoading}
        />
      }
      hasControlsApplied={searchQuery.length > 0 || sortBy !== null}
      onReset={() => {
        setSearchQuery("");
        setSortBy(null);
      }}
      selection={
        canEdit
          ? {
              selectedCount: selection.selectedRows.length,
              allSelected: selection.allSelected,
              onToggleAll: selection.toggleAll,
              actions: (
                <BulkActions
                  rows={selection.selectedRows}
                  itemsLabel={(count) => t("visibleCount", { count })}
                  fields={[
                    { key: "price", type: "number", label: `${t("rate")} (${t("unit")})`, hint: t("bulkHint"), min: 0 },
                  ]}
                  onEdit={saveBulk}
                  onSelect={selection.select}
                />
              ),
            }
          : undefined
      }
      emptyTitle={t("empty")}
      emptyBody={t("emptyBody")}
      filteredTitle={t("filteredTitle")}
    >
      {visibleServices.map((service) => {
        const value = drafts[service.id] ?? service.price?.toString() ?? "";
        const invalid = parseRate(value) === undefined;
        return (
          <TableRow
            key={service.id}
            name={service.name}
            nameClassName="max-w-48 sm:max-w-md"
            media={
              <span className="bg-muted text-muted-foreground flex size-7 shrink-0 items-center justify-center overflow-hidden rounded border text-[10px] font-medium">
                {service.image ? (
                  <Image src={service.image} alt="" width={56} height={56} className="size-full object-cover" />
                ) : (
                  service.name.slice(0, 2).toUpperCase()
                )}
              </span>
            }
            selection={
              canEdit
                ? { selected: selection.isSelected(service.id), onToggle: () => selection.toggle(service.id) }
                : undefined
            }
            onOpen={() => openService(service.id)}
            menuLabel={t("rowActions")}
            menu={
              <DropdownMenuItem onClick={() => openService(service.id)}>
                <Eye />
                {t("open")}
              </DropdownMenuItem>
            }
          >
            <TableCell interactive>
              <span className="relative w-40">
                <Input
                  value={value}
                  onChange={(event) => setDrafts((current) => ({ ...current, [service.id]: event.target.value }))}
                  onKeyDown={(event) => {
                    if (event.key === "Enter") save();
                  }}
                  inputMode="decimal"
                  placeholder="—"
                  disabled={!canEdit || isSaving}
                  aria-label={t("rateFor", { name: service.name })}
                  aria-invalid={invalid}
                  title={invalid ? t("errors.invalid") : undefined}
                  className="h-8 rounded-md pr-12 text-right text-[13px] tabular-nums shadow-none"
                />
                <span className="text-muted-foreground pointer-events-none absolute inset-y-0 right-3 flex items-center text-xs">
                  {t("unit")}
                </span>
              </span>
            </TableCell>
          </TableRow>
        );
      })}
    </TableShell>
  );
}

export { PriceList };

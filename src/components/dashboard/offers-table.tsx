"use client";

import { CalendarDays, ChevronDown, Download, Eye, FileText, Plus } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { useDeferredValue, useMemo, useOptimistic, useState, useTransition } from "react";

import { deleteOffers, setOfferStatus, updateOffers } from "@/app/[locale]/(frontend)/dashboard/offers/actions";
import { BulkActions, type BulkField, useRowSelection } from "@/components/dashboard/bulk-actions";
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
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { formatDashboardDate } from "@/lib/dashboard-locale-shared";
import { isOfferStatus, OFFER_STATUSES, type OfferStatus } from "@/lib/offer-status";
import type { TaskPerson } from "@/lib/tasks";
import { cn } from "@/lib/utils";

// ---------------------------------------------------------------------------
// Offers table — /dashboard/offers
// ---------------------------------------------------------------------------
//
// Filterable, sortable table of every offer. A row click opens the offer
// page. Only admins manage offers (see the Offers collection), so others see
// the status as a plain badge and no New Offer button.

type OffersTableItem = {
  id: number;
  status: OfferStatus;
  clientName: string;
  logoUrl: string | null;
  services: string[];
  // EUR after discount; null when the offer can't be priced.
  price: number | null;
  preparedBy: TaskPerson | null;
  // yyyy-mm-dd
  date: string;
  validUntil: string;
  // Past its valid-until date while still waiting for an answer.
  expired: boolean;
};

const COLUMNS = [
  { key: "status", width: "min-w-36" },
  { key: "services", width: "min-w-56" },
  { key: "price", width: "min-w-32" },
  { key: "date", width: "min-w-36" },
  { key: "validUntil", width: "min-w-40" },
  { key: "preparedBy", width: "min-w-48" },
] as const;

type SortKey = (typeof COLUMNS)[number]["key"] | "name";
type Sort = TableSort<SortKey>;

// The Sort menu; the column headings offer the rest.
const SORT_PRESETS: { name: "default" | "name" | "status" | "validUntil" | "price"; value: Sort }[] = [
  { name: "default", value: null },
  { name: "name", value: { key: "name", direction: "asc" } },
  { name: "status", value: { key: "status", direction: "asc" } },
  { name: "validUntil", value: { key: "validUntil", direction: "asc" } },
  { name: "price", value: { key: "price", direction: "desc" } },
];

const STATUS_BADGE: Record<OfferStatus, string> = {
  draft: "bg-muted text-muted-foreground",
  sent: "bg-amber-100 text-amber-800",
  accepted: "bg-green-100 text-green-800",
  declined: "bg-red-100 text-red-800",
};

const ALL_STATUSES: string[] = [...OFFER_STATUSES];

function OfferStatusSelect({ offer, canManage }: { offer: OffersTableItem; canManage: boolean }) {
  const t = useTranslations("Offers");
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [status, setOptimisticStatus] = useOptimistic(offer.status);

  if (!canManage) return <Badge className={STATUS_BADGE[status]}>{t(`status.${status}`)}</Badge>;

  const onValueChange = (value: unknown) => {
    if (!isOfferStatus(value) || value === status) return;
    startTransition(async () => {
      setOptimisticStatus(value);
      const result = await setOfferStatus(offer.id, value);
      if (!result.success) window.alert(result.error);
      router.refresh();
    });
  };

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        aria-label={t("table.changeStatus")}
        disabled={isPending}
        className="focus-visible:ring-ring/50 inline-flex rounded-4xl outline-none focus-visible:ring-3 disabled:opacity-70"
      >
        <Badge className={cn("cursor-pointer gap-1", STATUS_BADGE[status])}>
          {t(`status.${status}`)}
          <ChevronDown className="size-3" aria-hidden="true" />
        </Badge>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start">
        <DropdownMenuRadioGroup value={status} onValueChange={onValueChange}>
          {OFFER_STATUSES.map((value) => (
            <DropdownMenuRadioItem key={value} value={value}>
              {t(`status.${value}`)}
            </DropdownMenuRadioItem>
          ))}
        </DropdownMenuRadioGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

function OffersTable({
  offers,
  users = [],
  currentUserId = null,
  canManage = false,
  isLoading = false,
}: {
  offers: OffersTableItem[];
  // Everyone who can be set as "Prepared by".
  users?: { id: number; name: string }[];
  currentUserId?: number | null;
  canManage?: boolean;
  isLoading?: boolean;
}) {
  const t = useTranslations("Offers");
  const locale = useLocale();
  const router = useRouter();

  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState(ALL_STATUSES);
  const [serviceFilter, setServiceFilter] = useState<(string | number)[]>([]);
  const [preparedByFilter, setPreparedByFilter] = useState<PersonFilter>("all");
  const [sortBy, setSortBy] = useState<Sort>(null);
  const deferredSearchQuery = useDeferredValue(searchQuery);

  const formatDay = (day: string) => formatDashboardDate(day, locale, { dateStyle: "medium", timeZone: "UTC" });
  const formatPrice = (price: number) =>
    new Intl.NumberFormat(locale, {
      style: "currency",
      currency: "EUR",
      // "€1,200", but "€1,234.50"
      trailingZeroDisplay: "stripIfInteger",
    }).format(price);

  // Filter choices: only services and people some offer has.
  const services = useMemo(
    () =>
      [...new Set(offers.flatMap((offer) => offer.services))]
        .sort((a, b) => a.localeCompare(b, locale))
        .map((name) => ({ value: name, label: name })),
    [locale, offers],
  );
  const people = useMemo(() => {
    const byId = new Map(offers.flatMap(({ preparedBy }) => (preparedBy ? [[preparedBy.id, preparedBy]] : [])));
    return [...byId.values()].sort((a, b) => a.name.localeCompare(b.name, locale));
  }, [locale, offers]);

  const visibleOffers = useMemo(() => {
    const query = deferredSearchQuery.trim().toLowerCase();
    const filtered = offers.filter((offer) => {
      if (!statusFilter.includes(offer.status)) return false;
      if (serviceFilter.length > 0 && !offer.services.some((name) => serviceFilter.includes(name))) return false;
      if (!matchesPerson(preparedByFilter, offer.preparedBy ? [offer.preparedBy.id] : [], currentUserId)) return false;
      if (!query) return true;

      return [`#${offer.id}`, offer.clientName, ...offer.services, offer.preparedBy?.name ?? "", t(`status.${offer.status}`)]
        .join(" ")
        .toLowerCase()
        .includes(query);
    });

    const sortValue = (offer: OffersTableItem, key: SortKey) => {
      switch (key) {
        case "name":
          return offer.clientName;
        case "status":
          return OFFER_STATUSES.indexOf(offer.status);
        case "services":
          return offer.services.join(", ");
        case "preparedBy":
          return offer.preparedBy?.name;
        default:
          return offer[key];
      }
    };
    return sortRows(filtered, sortBy, sortValue, (offer) => offer.clientName, locale);
  }, [currentUserId, deferredSearchQuery, locale, offers, preparedByFilter, serviceFilter, sortBy, statusFilter, t]);

  const activeFilterCount = serviceFilter.length + (preparedByFilter === "all" ? 0 : 1);

  const selection = useRowSelection(visibleOffers);
  const bulkFields: BulkField[] = [
    {
      key: "status",
      type: "select",
      label: t("table.columns.status"),
      hint: t("table.statusHint"),
      options: OFFER_STATUSES.map((status) => ({ value: status, label: t(`status.${status}`) })),
    },
    {
      key: "preparedBy",
      type: "select",
      label: t("table.columns.preparedBy"),
      options: users.map((user) => ({ value: user.id, label: user.name })),
    },
    { key: "date", type: "date", label: t("table.columns.date"), required: true },
    { key: "validUntil", type: "date", label: t("table.columns.validUntil"), required: true },
    { key: "fixedPrice", type: "number", label: t("table.fixedPrice"), hint: t("table.fixedPriceHint"), min: 0 },
    { key: "discount", type: "number", label: t("table.discount"), min: 0, max: 100 },
  ];

  const resetControls = () => {
    setSearchQuery("");
    setStatusFilter(ALL_STATUSES);
    setServiceFilter([]);
    setPreparedByFilter("all");
    setSortBy(null);
  };

  const renderCell = (offer: OffersTableItem, column: (typeof COLUMNS)[number]["key"]) => {
    switch (column) {
      case "status":
        return <OfferStatusSelect offer={offer} canManage={canManage} />;
      case "services":
        return <ListValue values={offer.services} />;
      case "price":
        return offer.price === null ? (
          <EmptyValue />
        ) : (
          <span className="text-[13px] font-medium whitespace-nowrap tabular-nums">{formatPrice(offer.price)}</span>
        );
      case "date":
        return <TextValue value={formatDay(offer.date)} />;
      case "validUntil":
        return (
          <span
            className={cn(
              "flex items-center gap-2 text-[13px] whitespace-nowrap",
              offer.expired && "font-medium text-red-600 dark:text-red-400",
            )}
            title={offer.expired ? t("table.expired") : undefined}
          >
            <CalendarDays className={cn("size-3.5", !offer.expired && "text-muted-foreground")} aria-hidden="true" />
            {formatDay(offer.validUntil)}
          </span>
        );
      case "preparedBy":
        return offer.preparedBy ? (
          <AssigneeAvatars people={[offer.preparedBy]} showName className="text-[13px]" />
        ) : (
          <EmptyValue />
        );
    }
  };

  return (
    <TableShell
      icon={FileText}
      title={t("title")}
      description={t("description")}
      action={
        canManage ? (
          <Button
            size="sm"
            className="h-9 rounded-lg px-4"
            nativeButton={false}
            render={<Link href="/dashboard/offers/new" />}
          >
            <Plus className="mr-2 size-3.5" />
            {t("new")}
          </Button>
        ) : null
      }
      nameLabel={t("table.columns.client")}
      columns={COLUMNS.map(({ key, width }) => ({ key, width, label: t(`table.columns.${key}`), sortable: true }))}
      sort={sortBy}
      onSortChange={setSortBy}
      isLoading={isLoading}
      countLabel={t("table.visibleCount", { count: visibleOffers.length })}
      visibleCount={visibleOffers.length}
      totalCount={offers.length}
      searchLabel={t("table.search")}
      searchQuery={searchQuery}
      onSearchQueryChange={setSearchQuery}
      menus={
        <>
          <StatusMenu
            choices={OFFER_STATUSES.map((status) => ({ value: status, label: t(`status.${status}`) }))}
            selected={statusFilter}
            onChange={setStatusFilter}
            disabled={isLoading}
          />
          <FilterMenu
            activeCount={activeFilterCount}
            disabled={isLoading}
            person={{
              label: t("table.columns.preparedBy"),
              meLabel: t("table.mine"),
              users: people,
              currentUserId,
              value: preparedByFilter,
              onChange: setPreparedByFilter,
            }}
            groups={[
              {
                label: t("table.columns.services"),
                choices: services,
                selected: serviceFilter,
                onChange: setServiceFilter,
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
        activeFilterCount > 0 ||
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
                  rows={selection.selectedRows.map((offer) => ({
                    id: offer.id,
                    name: `#${offer.id} ${offer.clientName}`.trim(),
                  }))}
                  itemsLabel={(count) => t("table.visibleCount", { count })}
                  fields={bulkFields}
                  deleteFailedHint={t("table.deleteFailedHint")}
                  onEdit={updateOffers}
                  onDelete={deleteOffers}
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
      {visibleOffers.map((offer) => (
        <TableRow
          key={offer.id}
          name={offer.clientName || `#${offer.id}`}
          detail={`#${offer.id}`}
          logoUrl={offer.logoUrl}
          selection={
            canManage
              ? { selected: selection.isSelected(offer.id), onToggle: () => selection.toggle(offer.id) }
              : undefined
          }
          onOpen={() => router.push(`/offers/${offer.id}`)}
          menuLabel={t("table.rowActions")}
          menu={
            <>
              <DropdownMenuItem onClick={() => router.push(`/offers/${offer.id}`)}>
                <Eye />
                {t("table.open")}
              </DropdownMenuItem>
              <DropdownMenuItem render={<a href={`/offers/${offer.id}/pdf`} target="_blank" rel="noopener" />}>
                <Download />
                {t("table.pdf")}
              </DropdownMenuItem>
            </>
          }
        >
          {COLUMNS.map(({ key }) => (
            <TableCell key={key} interactive={key === "status" && canManage}>
              {renderCell(offer, key)}
            </TableCell>
          ))}
        </TableRow>
      ))}
    </TableShell>
  );
}

export { OffersTable };
export type { OffersTableItem };

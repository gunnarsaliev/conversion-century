"use client";

import { ArrowUpDown, CircleDot, List, Plus, Search, SlidersHorizontal, Sparkles } from "lucide-react";
import { useTranslations } from "next-intl";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";

import { PROJECT_ICON } from "./issue-core";
import { COLUMN_CONFIG, type TasksView, toolbarButtonClassName } from "./issue-spreadsheet-1";

// ---------------------------------------------------------------------------
// Loading states for the Tasks pages
// ---------------------------------------------------------------------------
//
// The page chrome (title, toolbar, column headings) is real and identical to
// the loaded page; only the part that depends on task data — the count and
// the rows — is a skeleton, so nothing jumps when the data arrives. Controls
// are disabled until then.

const ROW_COUNT = 10;
// Varying widths so the rows don't look stamped out.
const NAME_WIDTHS = ["w-3/5", "w-2/5", "w-1/2", "w-3/4", "w-2/3"];

export function TasksSpreadsheetSkeleton({ view = "all" }: { view?: TasksView }) {
  const t = useTranslations("Tasks");
  const ProjectIcon = PROJECT_ICON;

  return (
    <div
      aria-busy="true"
      className="-m-3 flex h-[calc(100svh-3.5rem)] flex-col overflow-hidden bg-white sm:-m-4 md:-m-6 lg:h-[calc(100svh-4.5rem-2px)] dark:bg-background"
    >
      <div className="border-b">
        <div className="flex min-h-14 items-center gap-4 px-4 sm:px-6">
          <div className="flex min-w-0 flex-1 items-center gap-2">
            <div className="text-foreground flex size-7 shrink-0 items-center justify-center rounded-md border">
              <ProjectIcon className="size-4" />
            </div>
            <h1 className="text-foreground/85 truncate px-2 text-[14px] font-medium">
              {view === "mine" ? t("mine.title") : t("title")}
            </h1>
            <span className="text-muted-foreground hidden truncate text-[13px] md:inline">
              {view === "mine" ? t("mine.description") : t("description")}
            </span>
          </div>
          <Button size="sm" className="h-9 rounded-lg px-4" disabled>
            <Plus className="mr-2 size-3.5" />
            {t("new")}
          </Button>
        </div>
      </div>

      <div className="border-b px-4 py-3 sm:px-6">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          {/* The count is data: skeleton */}
          <Skeleton className="h-5 w-24" />
          <div className="grid min-w-0 grid-cols-3 items-center gap-2 sm:flex sm:flex-row sm:items-center">
            <div className="relative col-span-3 min-w-0 sm:w-60 lg:w-72">
              <Search className="text-muted-foreground absolute top-1/2 left-3 size-4 -translate-y-1/2" />
              <Input disabled placeholder={t("search")} aria-label={t("search")} className="h-9 rounded-lg pl-9 shadow-none" />
            </div>
            <Button variant="outline" size="sm" className={toolbarButtonClassName} disabled>
              <CircleDot className="size-3.5" />
              {t("fields.status")}
            </Button>
            <Button variant="outline" size="sm" className={toolbarButtonClassName} disabled>
              <SlidersHorizontal className="size-3.5" />
              {t("filters.title")}
            </Button>
            <Button variant="outline" size="sm" className={toolbarButtonClassName} disabled>
              <ArrowUpDown className="size-3.5" />
              {t("sort.title")}
            </Button>
          </div>
        </div>
      </div>

      <div className="min-h-0 flex-1 overflow-hidden">
        <table className="w-full min-w-[1240px] border-separate border-spacing-0 bg-white dark:bg-background">
          <thead>
            <tr>
              <th className="h-11 min-w-[320px] border-r border-b px-4 text-left text-[13px] font-medium text-zinc-900 sm:min-w-[360px] dark:text-zinc-100">
                {t("fields.name")}
              </th>
              {COLUMN_CONFIG.map((column) => (
                <th
                  key={column.key}
                  className={cn(
                    "h-11 border-r border-b px-4 text-left text-[13px] font-medium text-zinc-900 last:border-r-0 dark:text-zinc-100",
                    column.width,
                  )}
                >
                  {t(`columns.${column.key}`)}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {Array.from({ length: ROW_COUNT }, (_, row) => (
              <tr key={row}>
                <td className="h-11 border-r border-b px-4">
                  <Skeleton className={cn("h-3.5", NAME_WIDTHS[row % NAME_WIDTHS.length])} />
                </td>
                <td className="border-r border-b px-4">
                  <Skeleton className="h-3.5 w-28" />
                </td>
                <td className="border-r border-b px-4">
                  <Skeleton className="h-6 w-24 rounded-md" />
                </td>
                <td className="border-r border-b px-4">
                  <Skeleton className="h-3.5 w-16" />
                </td>
                <td className="border-r border-b px-4">
                  <Skeleton className="h-3.5 w-20" />
                </td>
                <td className="border-r border-b px-4">
                  <div className="flex items-center gap-2">
                    <Skeleton className="size-6 rounded-full" />
                    <Skeleton className="h-3.5 w-24" />
                  </div>
                </td>
                <td className="border-b px-4">
                  {row % 3 === 0 ? <Skeleton className="h-3.5 w-32" /> : <Skeleton className="h-3.5 w-4" />}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export function ImportantTasksSkeleton() {
  const t = useTranslations("Tasks");

  return (
    <div
      aria-busy="true"
      className="-m-3 min-h-[calc(100svh-3.5rem)] bg-white p-4 sm:-m-4 sm:p-6 md:-m-6 md:p-8 lg:min-h-[calc(100svh-4.5rem-2px)] dark:bg-background"
    >
      <div className="mx-auto max-w-3xl">
        <header className="mb-6 flex flex-wrap items-start justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className="flex size-10 shrink-0 items-center justify-center rounded-lg border">
              <Sparkles className="size-5" aria-hidden="true" />
            </div>
            <div>
              <h1 className="flex items-center gap-2 text-lg font-semibold">
                {t("important.title")} <Skeleton className="h-5 w-8" />
              </h1>
              <p className="text-muted-foreground text-sm">{t("important.description")}</p>
            </div>
          </div>
          <div className="flex gap-2">
            <Button variant="outline" size="sm" className="h-9 rounded-lg bg-white dark:bg-input/30" disabled>
              <List />
              {t("important.allTasks")}
            </Button>
            <Button size="sm" className="h-9 rounded-lg px-4" disabled>
              {t("new")}
            </Button>
          </div>
        </header>

        <ul className="divide-y border-y">
          {Array.from({ length: 6 }, (_, row) => (
            <li key={row} className="flex items-start gap-3 py-3 sm:px-2">
              <Skeleton className="mt-0.5 size-5 shrink-0 rounded-full" />
              <div className="min-w-0 flex-1 space-y-2">
                <Skeleton className={cn("h-4", NAME_WIDTHS[row % NAME_WIDTHS.length])} />
                <Skeleton className="h-3 w-4/5" />
                <div className="flex gap-3">
                  <Skeleton className="h-3 w-20" />
                  <Skeleton className="h-3 w-14" />
                  <Skeleton className="h-3 w-24" />
                </div>
              </div>
              <Skeleton className="size-6 shrink-0 rounded-full" />
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}

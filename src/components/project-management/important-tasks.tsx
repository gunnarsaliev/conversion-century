"use client";

import { CalendarDays, Check, ChevronDown, Flag, List, ListChecks, Repeat, Sparkles } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { useMemo, useOptimistic, useState, useTransition } from "react";
import { toast } from "sonner";

import { setTaskStatus } from "@/app/[locale]/(frontend)/dashboard/tasks/actions";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty";
import type { CommentPerson } from "@/lib/task-comments";
import type { TaskFormOptions } from "@/lib/tasks";
import { cn } from "@/lib/utils";

import { AssigneeAvatars } from "./assignee-avatars";
import {
  type IssueStatus,
  isOverdue,
  PRIORITY_CLASS_NAMES,
  PRIORITY_RING,
  PRIORITY_WEIGHT,
  type ProjectIssue,
} from "./issue-core";
import { TaskDialog } from "./task-dialog";

// ---------------------------------------------------------------------------
// Important tasks — the shadcn-admin todo "Important" page, on real Tasks
// ---------------------------------------------------------------------------
//
// "Important" = urgent or high priority. Open tasks first (most urgent, then
// soonest due), done ones in a collapsible section. A row opens the task
// details dialog with comments; the circle toggles Done.

const isImportant = (issue: ProjectIssue) => issue.priority === "urgent" || issue.priority === "high";

const byUrgency = (a: ProjectIssue, b: ProjectIssue) =>
  PRIORITY_WEIGHT[a.priority] - PRIORITY_WEIGHT[b.priority] || a.dueDate.localeCompare(b.dueDate);

export function ImportantTasks({
  issues,
  options,
  currentUser,
}: {
  issues: ProjectIssue[];
  options: TaskFormOptions;
  currentUser: CommentPerson | null;
}) {
  const t = useTranslations("Tasks");
  const router = useRouter();
  const [, startTransition] = useTransition();
  const [optimisticIssues, setOptimisticStatus] = useOptimistic(
    issues,
    (current, update: { id: number; status: IssueStatus }) =>
      current.map((issue) => (issue.id === update.id ? { ...issue, status: update.status } : issue)),
  );
  const [detailsId, setDetailsId] = useState<number | null>(null);
  const [detailsOpen, setDetailsOpen] = useState(false);
  // The new-task dialog; a fresh key per opening resets the draft.
  const [newTask, setNewTask] = useState({ key: 0, open: false });
  const openNewTask = () => setNewTask((current) => ({ key: current.key + 1, open: true }));
  const [completedOpen, setCompletedOpen] = useState(true);
  const today = new Date().toISOString().slice(0, 10);

  const { open, done } = useMemo(() => {
    const important = optimisticIssues.filter(isImportant);
    return {
      open: important.filter((issue) => issue.status !== "done").sort(byUrgency),
      done: important.filter((issue) => issue.status === "done").sort((a, b) => b.dueDate.localeCompare(a.dueDate)),
    };
  }, [optimisticIssues]);

  const detailsIssue = issues.find((issue) => issue.id === detailsId) ?? null;

  const toggleDone = (issue: ProjectIssue) => {
    const status: IssueStatus = issue.status === "done" ? "todo" : "done";
    startTransition(async () => {
      setOptimisticStatus({ id: issue.id, status });
      const result = await setTaskStatus(issue.id, status);
      if (!result.success) toast.error(result.error);
      else if (status === "done") {
        toast.success(t("dialog.completed"), {
          description: issue.recurrence ? t("dialog.nextOccurrence") : issue.name,
        });
      }
      router.refresh();
    });
  };

  const openDetails = (issue: ProjectIssue) => {
    setDetailsId(issue.id);
    setDetailsOpen(true);
  };

  const row = (issue: ProjectIssue) => (
    <TaskRow
      key={issue.id}
      issue={issue}
      overdue={isOverdue(issue, today)}
      onToggle={() => toggleDone(issue)}
      onOpen={() => openDetails(issue)}
    />
  );

  return (
    <div className="-m-3 min-h-[calc(100svh-3.5rem)] bg-white p-4 sm:-m-4 sm:p-6 md:-m-6 md:p-8 lg:min-h-[calc(100svh-4.5rem-2px)] dark:bg-background">
      <div className="mx-auto max-w-3xl">
        <header className="mb-6 flex flex-wrap items-start justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className="flex size-10 shrink-0 items-center justify-center rounded-lg border">
              <Sparkles className="size-5" aria-hidden="true" />
            </div>
            <div>
              <h1 className="text-lg font-semibold">
                {t("important.title")}{" "}
                <span className="text-muted-foreground font-normal tabular-nums">({open.length})</span>
              </h1>
              <p className="text-muted-foreground text-sm">{t("important.description")}</p>
            </div>
          </div>
          <div className="flex gap-2">
            <Button
              variant="outline"
              size="sm"
              className="h-9 rounded-lg bg-white dark:bg-input/30"
              render={<Link href="/dashboard/tasks" />}
            >
              <List />
              {t("important.allTasks")}
            </Button>
            <Button size="sm" className="h-9 rounded-lg px-4" onClick={openNewTask}>
              {t("new")}
            </Button>
          </div>
        </header>

        {open.length === 0 && done.length === 0 ? (
          <Empty className="border border-dashed">
            <EmptyHeader>
              <EmptyMedia variant="icon">
                <Sparkles />
              </EmptyMedia>
              <EmptyTitle>{t("important.emptyTitle")}</EmptyTitle>
              <EmptyDescription>{t("important.emptyDescription")}</EmptyDescription>
            </EmptyHeader>
          </Empty>
        ) : (
          <>
            {open.length > 0 ? <ul className="divide-y border-y">{open.map(row)}</ul> : null}

            {done.length > 0 ? (
              <section className="mt-8">
                <button
                  type="button"
                  aria-expanded={completedOpen}
                  onClick={() => setCompletedOpen((value) => !value)}
                  className="text-muted-foreground hover:text-foreground mb-2 flex items-center gap-1.5 text-sm font-medium"
                >
                  <ChevronDown
                    className={cn("size-4 transition-transform", !completedOpen && "-rotate-90")}
                    aria-hidden="true"
                  />
                  {t("important.completed")} <span className="tabular-nums">({done.length})</span>
                </button>
                {completedOpen ? <ul className="divide-y border-y">{done.map(row)}</ul> : null}
              </section>
            ) : null}
          </>
        )}
      </div>

      <TaskDialog
        issue={detailsIssue}
        open={detailsOpen && detailsIssue !== null}
        onOpenChange={setDetailsOpen}
        options={options}
        currentUser={currentUser}
      />

      <TaskDialog
        key={`new-${newTask.key}`}
        creating
        createDefaults={{ priority: "high" }}
        issue={null}
        open={newTask.open}
        onOpenChange={(value) => setNewTask((current) => ({ ...current, open: value }))}
        options={options}
        currentUser={currentUser}
      />
    </div>
  );
}

function TaskRow({
  issue,
  overdue,
  onToggle,
  onOpen,
}: {
  issue: ProjectIssue;
  overdue: boolean;
  onToggle: () => void;
  onOpen: () => void;
}) {
  const t = useTranslations("Tasks");
  const done = issue.status === "done";

  return (
    <li className="group flex items-start gap-3 py-3 transition-colors hover:bg-zinc-50 sm:px-2 dark:hover:bg-zinc-900">
      <button
        type="button"
        role="checkbox"
        aria-checked={done}
        aria-label={done ? t("markOpen") : t("markDone")}
        onClick={onToggle}
        className={cn(
          "focus-visible:ring-ring/50 mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-full border-2 transition-colors outline-none focus-visible:ring-3",
          done ? "border-emerald-500 bg-emerald-500 text-white" : cn("hover:bg-emerald-50 dark:hover:bg-emerald-950/40", PRIORITY_RING[issue.priority]),
        )}
      >
        <Check className={cn("size-3", !done && "opacity-0 group-hover:opacity-40")} strokeWidth={3} />
      </button>

      <button type="button" onClick={onOpen} className="min-w-0 flex-1 text-left outline-none focus-visible:underline">
        <span className={cn("block truncate text-sm font-medium", done && "text-muted-foreground")}>
          {issue.name}
        </span>
        <span className="text-muted-foreground block truncate text-xs">{issue.description}</span>
        <span className="text-muted-foreground mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs">
          <span className={cn("flex items-center gap-1", overdue && "font-medium text-red-600 dark:text-red-400")}>
            <CalendarDays className="size-3.5" aria-hidden="true" />
            {issue.dueDate}
            {overdue ? ` · ${t("overdue")}` : null}
          </span>
          <span className="flex items-center gap-1">
            <Flag className={cn("size-3.5", PRIORITY_CLASS_NAMES[issue.priority])} aria-hidden="true" />
            {t(`priority.${issue.priority}`)}
          </span>
          {issue.client ? <span className="truncate"># {issue.client.name}</span> : null}
          {issue.subtasks.length > 0 ? (
            <span className="flex items-center gap-1 tabular-nums">
              <ListChecks className="size-3.5" aria-hidden="true" />
              {issue.subtasks.filter((item) => item.done).length}/{issue.subtasks.length}
            </span>
          ) : null}
          {issue.recurrence ? (
            <span className="flex items-center gap-1">
              <Repeat className="size-3.5" aria-hidden="true" />
              {t(`frequency.${issue.recurrence.frequency}`)}
            </span>
          ) : null}
        </span>
      </button>

      {issue.assignees.length > 0 ? <AssigneeAvatars people={issue.assignees} className="shrink-0" /> : null}
    </li>
  );
}

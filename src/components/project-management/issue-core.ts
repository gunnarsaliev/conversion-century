import { FolderKanban } from "lucide-react";

import type { TaskFormValues } from "@/lib/task-form-schema";
import {
  TASK_FREQUENCIES,
  TASK_PRIORITIES,
  TASK_STATUSES,
  type TaskPriority,
  type TaskStatus,
} from "@/lib/task-options";
import type { TaskListItem } from "@/lib/tasks";

// ---------------------------------------------------------------------------
// Project management core — shared by the issue spreadsheet and sheet
// ---------------------------------------------------------------------------
//
// The UI's "issues" are records of the Tasks collection
// (src/collections/Tasks.ts). Option values come from src/lib/task-options;
// labels come from the dashboard's "Tasks" messages.

export type IssueStatus = TaskStatus;
export type IssuePriority = TaskPriority;
export type ProjectIssue = TaskListItem;

export const ISSUE_STATUS_OPTIONS = TASK_STATUSES;
export const ISSUE_PRIORITY_OPTIONS = TASK_PRIORITIES;
export const ISSUE_FREQUENCY_OPTIONS = TASK_FREQUENCIES;

// Statuses shown by default: everything except Done.
export const DEFAULT_VISIBLE_STATUSES: TaskStatus[] = TASK_STATUSES.filter((status) => status !== "done");

export const PROJECT_ICON = FolderKanban;

export const STATUS_STYLES: Record<IssueStatus, { badgeClassName: string; dotClassName: string }> = {
  backlog: {
    badgeClassName:
      "border-zinc-200 bg-white text-zinc-700 dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-300",
    dotClassName: "bg-zinc-400 dark:bg-zinc-500",
  },
  todo: {
    badgeClassName:
      "border-cyan-200 bg-cyan-50 text-cyan-700 dark:border-cyan-900 dark:bg-cyan-950/30 dark:text-cyan-200",
    dotClassName: "bg-cyan-400 dark:bg-cyan-500",
  },
  "in-progress": {
    badgeClassName:
      "border-amber-200 bg-amber-50 text-amber-700 dark:border-amber-900 dark:bg-amber-950/30 dark:text-amber-200",
    dotClassName: "bg-amber-400 dark:bg-amber-500",
  },
  review: {
    badgeClassName:
      "border-fuchsia-200 bg-fuchsia-50 text-fuchsia-700 dark:border-fuchsia-900 dark:bg-fuchsia-950/30 dark:text-fuchsia-200",
    dotClassName: "bg-fuchsia-400 dark:bg-fuchsia-500",
  },
  done: {
    badgeClassName:
      "border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-900 dark:bg-emerald-950/30 dark:text-emerald-200",
    dotClassName: "bg-emerald-400 dark:bg-emerald-500",
  },
};

export const PRIORITY_CLASS_NAMES: Record<IssuePriority, string> = {
  urgent: "text-red-600 dark:text-red-400",
  high: "text-orange-500 dark:text-orange-400",
  medium: "text-amber-500 dark:text-amber-400",
  low: "text-muted-foreground",
};

// Completion checkbox ring colour by priority (task dialog, important list).
export const PRIORITY_RING: Record<IssuePriority, string> = {
  urgent: "border-red-500",
  high: "border-orange-500",
  medium: "border-amber-500",
  low: "border-zinc-400",
};

export const PRIORITY_WEIGHT: Record<IssuePriority, number> = { urgent: 0, high: 1, medium: 2, low: 3 };

// Form values for an issue (the create dialog validates its draft with them).
export function toIssueFormValues(issue: ProjectIssue): TaskFormValues {
  return {
    name: issue.name,
    description: issue.description,
    clientId: issue.client?.id ?? 0,
    priority: issue.priority,
    dueDate: issue.dueDate,
    assigneeIds: issue.assignees.map((person) => person.id),
    status: issue.status,
    frequency: issue.recurrence?.frequency ?? "none",
    offerId: issue.recurrence?.offer?.id ?? null,
    repeatUntil: issue.recurrence?.repeatUntil ?? "",
    subtasks: issue.subtasks.map(({ title, done }) => ({ title, done })),
  };
}

// An issue is overdue when it isn't done and its due date has passed.
export function isOverdue(issue: ProjectIssue, today: string) {
  return issue.status !== "done" && issue.dueDate !== "" && issue.dueDate < today;
}

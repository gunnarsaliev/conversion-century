"use client";

import {
  Building2,
  CalendarDays,
  Check,
  Flag,
  Layers3,
  Plus,
  Repeat,
  Trash2,
  UserRound,
  X,
} from "lucide-react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { useState, useTransition } from "react";
import { toast } from "sonner";

import {
  createTask,
  deleteTask,
  setTaskStatus,
  type TaskPatch,
  updateTaskFields,
} from "@/app/[locale]/(frontend)/dashboard/tasks/actions";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Textarea } from "@/components/ui/textarea";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import type { CommentPerson } from "@/lib/task-comments";
import { taskFormSchema } from "@/lib/task-form-schema";
import type { TaskFrequency } from "@/lib/task-options";
import type { TaskFormOptions } from "@/lib/tasks";
import { cn } from "@/lib/utils";

import {
  ISSUE_FREQUENCY_OPTIONS,
  ISSUE_PRIORITY_OPTIONS,
  ISSUE_STATUS_OPTIONS,
  toIssueFormValues,
  type IssueStatus,
  isOverdue,
  PRIORITY_CLASS_NAMES,
  PRIORITY_RING,
  type ProjectIssue,
  STATUS_STYLES,
} from "../issue-core";
import { AssigneeAvatars } from "../assignee-avatars";
import { TaskComments } from "./comments";
import { TaskSubtasks } from "./subtasks";

// ---------------------------------------------------------------------------
// Task details dialog — adapted from the shadcn-admin todo dialog
// ---------------------------------------------------------------------------
//
// Two columns: title, description, subtasks and comments on the left;
// properties on the right. Viewing a task, every change saves immediately
// (updateTaskFields / setTaskStatus) and refreshes the page data; Done still
// runs the recurrence hook. Creating (`creating`), the same layout edits a
// draft, and "Create task" saves it in one go (comments come after).

type TaskDialogProps = {
  issue: ProjectIssue | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  options: TaskFormOptions;
  currentUser: CommentPerson | null;
  // New-task mode. Give the dialog a fresh `key` per new task to reset it.
  creating?: boolean;
  createDefaults?: Partial<Pick<ProjectIssue, "priority">>;
};

// An empty task for the create mode: assigned to you, due date unset.
function blankIssue(currentUser: CommentPerson | null, defaults: TaskDialogProps["createDefaults"]): ProjectIssue {
  return {
    id: 0,
    name: "",
    description: "",
    client: null,
    priority: defaults?.priority ?? "medium",
    status: "todo",
    dueDate: "",
    assignees: currentUser ? [currentUser] : [],
    subtasks: [],
    recurrence: null,
    isRepeat: false,
  };
}

export function TaskDialog({
  issue,
  open,
  onOpenChange,
  options,
  currentUser,
  creating = false,
  createDefaults,
}: TaskDialogProps) {
  const t = useTranslations("Tasks");
  const router = useRouter();
  const [local, setLocal] = useState<ProjectIssue | null>(() =>
    creating ? blankIssue(currentUser, createDefaults) : issue,
  );
  const [, startTransition] = useTransition();
  const [createError, setCreateError] = useState<string | null>(null);
  const [isCreating, setIsCreating] = useState(false);

  // Follow the selected task and fresh server data (after router.refresh).
  const [syncedFrom, setSyncedFrom] = useState(issue);
  if (!creating && issue !== syncedFrom) {
    setSyncedFrom(issue);
    if (issue) setLocal(issue);
  }

  if (!local) return null;

  const save = (patch: TaskPatch, optimistic: Partial<ProjectIssue>) => {
    setLocal((current) => (current ? { ...current, ...optimistic } : current));
    if (creating) {
      setCreateError(null);
      return;
    }
    startTransition(async () => {
      const result = await updateTaskFields(local.id, patch);
      if (!result.success) toast.error(result.error);
      router.refresh();
    });
  };

  const changeStatus = (status: IssueStatus) => {
    if (status === local.status) return;
    setLocal((current) => (current ? { ...current, status } : current));
    if (creating) return;
    startTransition(async () => {
      const result = await setTaskStatus(local.id, status);
      if (!result.success) toast.error(result.error);
      else if (status === "done") {
        toast.success(t("dialog.completed"), {
          description: local.recurrence ? t("dialog.nextOccurrence") : local.name,
        });
      }
      router.refresh();
    });
  };

  const handleCreate = async () => {
    const parsed = taskFormSchema(t).safeParse(toIssueFormValues(local));
    if (!parsed.success) {
      setCreateError(parsed.error.issues[0]?.message ?? t("errors.invalid"));
      return;
    }
    setIsCreating(true);
    const result = await createTask(parsed.data);
    setIsCreating(false);
    if (!result.success) {
      setCreateError(result.error);
      return;
    }
    toast.success(t("dialog.created"), { description: local.name });
    onOpenChange(false);
    router.refresh();
  };

  const handleDelete = async () => {
    if (!window.confirm(t("deleteConfirm", { name: local.name }))) return;
    const result = await deleteTask(local.id);
    if (!result.success) {
      toast.error(result.error);
      return;
    }
    onOpenChange(false);
    router.refresh();
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        showCloseButton={false}
        className="flex h-full w-full max-w-none flex-col gap-0 overflow-hidden rounded-none bg-white p-0 sm:h-auto sm:max-w-xl sm:rounded-xl md:max-w-3xl dark:bg-background"
      >
        <DialogTitle className="sr-only">
          {creating ? t("form.newTitle") : t("dialog.title", { name: local.name })}
        </DialogTitle>
        <DialogDescription className="sr-only">
          {creating ? t("form.sheetDescription") : local.description}
        </DialogDescription>

        {/* Header */}
        <div className="flex h-12 shrink-0 items-center justify-between gap-2 border-b px-4">
          <div className="flex min-w-0 items-center gap-2">
            {creating ? (
              <>
                <Plus className="text-muted-foreground size-4 shrink-0" aria-hidden="true" />
                <span className="truncate text-sm font-medium">{t("form.newTitle")}</span>
              </>
            ) : (
              <>
                <Building2 className="text-muted-foreground size-4 shrink-0" aria-hidden="true" />
                <span className="truncate text-sm font-medium">{local.client?.name ?? "—"}</span>
                <span className="text-muted-foreground text-xs tabular-nums">#{local.id}</span>
              </>
            )}
          </div>
          <div className="flex items-center gap-1">
            {creating ? null : (
              <HeaderAction label={t("delete")} onClick={handleDelete}>
                <Trash2 />
              </HeaderAction>
            )}
            <HeaderAction label={t("dialog.close")} onClick={() => onOpenChange(false)}>
              <X />
            </HeaderAction>
          </div>
        </div>

        {/* Two-column layout */}
        <div className="grid min-h-0 flex-1 grid-cols-1 overflow-y-auto md:min-h-[560px] md:grid-cols-8 sm:max-h-[calc(90vh-48px)]">
          <LeftColumn
            key={local.id}
            issue={local}
            currentUser={currentUser}
            creating={creating}
            onStatusChange={changeStatus}
            onSave={save}
          />
          <RightColumn issue={local} options={options} onStatusChange={changeStatus} onSave={save} />
        </div>

        {creating ? (
          <div className="flex shrink-0 flex-wrap items-center justify-end gap-2 border-t px-4 py-3">
            {createError ? (
              <p role="alert" className="text-destructive mr-auto text-sm">
                {createError}
              </p>
            ) : null}
            <Button variant="outline" onClick={() => onOpenChange(false)}>
              {t("form.cancel")}
            </Button>
            <Button onClick={handleCreate} disabled={isCreating}>
              {isCreating ? t("form.creating") : t("form.create")}
            </Button>
          </div>
        ) : null}
      </DialogContent>
    </Dialog>
  );
}

function HeaderAction({
  label,
  onClick,
  children,
}: {
  label: string;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <Tooltip>
      <TooltipTrigger
        render={<Button variant="ghost" size="icon-sm" aria-label={label} onClick={onClick} />}
      >
        {children}
      </TooltipTrigger>
      <TooltipContent>{label}</TooltipContent>
    </Tooltip>
  );
}

// ---------------------------------------------------------------------------
// Left column: complete toggle, title, description, comments
// ---------------------------------------------------------------------------

function LeftColumn({
  issue,
  currentUser,
  creating,
  onStatusChange,
  onSave,
}: {
  issue: ProjectIssue;
  currentUser: CommentPerson | null;
  creating: boolean;
  onStatusChange: (status: IssueStatus) => void;
  onSave: (patch: TaskPatch, optimistic: Partial<ProjectIssue>) => void;
}) {
  const t = useTranslations("Tasks");
  const [name, setName] = useState(issue.name);
  const [description, setDescription] = useState(issue.description);
  const done = issue.status === "done";

  // Pick up saved values (ours after a commit, or the edit sheet's).
  const [synced, setSynced] = useState({ name: issue.name, description: issue.description });
  if (synced.name !== issue.name || synced.description !== issue.description) {
    setSynced({ name: issue.name, description: issue.description });
    if (synced.name !== issue.name) setName(issue.name);
    if (synced.description !== issue.description) setDescription(issue.description);
  }

  const commitName = () => {
    const value = name.trim();
    if (!value && !creating) setName(issue.name);
    else if (value !== issue.name) onSave({ name: value }, { name: value });
  };
  const commitDescription = () => {
    const value = description.trim();
    if (!value && !creating) setDescription(issue.description);
    else if (value !== issue.description) onSave({ description: value }, { description: value });
  };

  return (
    <div className="flex flex-col gap-2 p-4 md:col-span-5 md:p-6">
      <div className="flex items-center gap-2">
        <button
          type="button"
          role="checkbox"
          aria-checked={done}
          aria-label={done ? t("markOpen") : t("markDone")}
          onClick={() => onStatusChange(done ? "todo" : "done")}
          className={cn(
            "focus-visible:ring-ring/50 flex size-5 shrink-0 items-center justify-center rounded-full border-2 transition-colors outline-none focus-visible:ring-3",
            done
              ? "border-emerald-500 bg-emerald-500 text-white"
              : cn("hover:bg-emerald-50 dark:hover:bg-emerald-950/40", PRIORITY_RING[issue.priority]),
          )}
        >
          <Check className={cn("size-3", !done && "opacity-0")} strokeWidth={3} />
        </button>
        <Input
          id="task-dialog-name"
          autoFocus={creating}
          value={name}
          onChange={(event) => setName(event.target.value)}
          onBlur={commitName}
          onKeyDown={(event) => {
            if (event.key === "Enter") event.currentTarget.blur();
            if (event.key === "Escape") {
              setName(issue.name);
              event.stopPropagation();
            }
          }}
          aria-label={t("fields.name")}
          placeholder={t("form.namePlaceholder")}
          className={cn(
            "h-auto border-none bg-transparent px-0 py-1 text-xl! font-semibold shadow-none focus-visible:ring-0 dark:bg-transparent",
            done && "text-muted-foreground",
          )}
        />
      </div>

      <Textarea
        id="task-dialog-description"
        value={description}
        onChange={(event) => setDescription(event.target.value)}
        onBlur={commitDescription}
        aria-label={t("fields.description")}
        placeholder={t("fields.description")}
        className="mb-4 min-h-20 resize-none border-0 bg-transparent px-0 text-sm shadow-none focus-visible:ring-0 dark:bg-transparent"
      />

      <TaskSubtasks subtasks={issue.subtasks} onChange={(subtasks) => onSave({ subtasks }, { subtasks })} />

      {creating ? (
        <p className="text-muted-foreground mt-auto border-t pt-3 text-xs">{t("dialog.commentsAfterCreate")}</p>
      ) : (
        <TaskComments taskId={issue.id} currentUser={currentUser} />
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Right column: properties
// ---------------------------------------------------------------------------

function RightColumn({
  issue,
  options,
  onStatusChange,
  onSave,
}: {
  issue: ProjectIssue;
  options: TaskFormOptions;
  onStatusChange: (status: IssueStatus) => void;
  onSave: (patch: TaskPatch, optimistic: Partial<ProjectIssue>) => void;
}) {
  const t = useTranslations("Tasks");
  const today = new Date().toISOString().slice(0, 10);
  const overdue = isOverdue(issue, today);
  const styles = STATUS_STYLES[issue.status];

  return (
    <div className="bg-muted/70 space-y-5 p-4 md:col-span-3 md:p-6">
      <Property label={t("fields.status")}>
        {(close) =>
          ISSUE_STATUS_OPTIONS.map((status) => (
            <OptionButton
              key={status}
              selected={issue.status === status}
              onClick={() => {
                onStatusChange(status);
                close();
              }}
            >
              <span className={cn("size-2 rounded-full", STATUS_STYLES[status].dotClassName)} />
              {t(`status.${status}`)}
            </OptionButton>
          ))
        }
        <span
          className={cn(
            "inline-flex h-6 items-center gap-1.5 rounded-md border px-2 text-[11px] font-medium",
            styles.badgeClassName,
          )}
        >
          <span className={cn("size-1.5 rounded-full", styles.dotClassName)} />
          {t(`status.${issue.status}`)}
        </span>
      </Property>

      <Property label={t("fields.priority")}>
        {(close) =>
          ISSUE_PRIORITY_OPTIONS.map((priority) => (
            <OptionButton
              key={priority}
              selected={issue.priority === priority}
              onClick={() => {
                onSave({ priority }, { priority });
                close();
              }}
            >
              <Flag className={cn("size-3.5", PRIORITY_CLASS_NAMES[priority])} />
              {t(`priority.${priority}`)}
            </OptionButton>
          ))
        }
        <ValueRow icon={<Flag className={cn("size-3.5", PRIORITY_CLASS_NAMES[issue.priority])} />}>
          {t(`priority.${issue.priority}`)}
        </ValueRow>
      </Property>

      <Property label={t("fields.dueDate")}>
        {(close) => (
          <Input
            type="date"
            defaultValue={issue.dueDate}
            aria-label={t("fields.dueDate")}
            onChange={(event) => {
              const value = event.target.value;
              if (/^\d{4}-\d{2}-\d{2}$/.test(value) && value !== issue.dueDate) {
                onSave({ dueDate: value }, { dueDate: value });
                close();
              }
            }}
          />
        )}
        <ValueRow
          icon={<CalendarDays className={cn("size-3.5", overdue ? "text-red-600" : "text-muted-foreground")} />}
          className={overdue ? "font-medium text-red-600 dark:text-red-400" : undefined}
        >
          {issue.dueDate || "—"}
          {overdue ? <span className="text-[11px] font-normal">· {t("overdue")}</span> : null}
        </ValueRow>
      </Property>

      <Property label={t("fields.assignee")}>
        {() =>
          options.users.map((user) => {
            const selected = issue.assignees.some((person) => person.id === user.id);
            // Toggle; the popover stays open so several can be picked.
            // The last assignee can't be removed (a task needs one).
            const lastOne = selected && issue.assignees.length === 1;
            return (
              <OptionButton
                key={user.id}
                selected={selected}
                disabled={lastOne}
                onClick={() => {
                  const next = selected
                    ? issue.assignees.filter((person) => person.id !== user.id)
                    : [...issue.assignees, { id: user.id, name: user.name, initials: initials(user.name), avatar: null }];
                  onSave({ assigneeIds: next.map((person) => person.id) }, { assignees: next });
                }}
              >
                <UserRound className="text-muted-foreground size-3.5" />
                {user.name}
              </OptionButton>
            );
          })
        }
        {issue.assignees.length > 0 ? (
          <div className="flex flex-col gap-1.5 py-1">
            {issue.assignees.map((person) => (
              <AssigneeAvatars key={person.id} people={[person]} size="size-5" showName className="text-xs" />
            ))}
          </div>
        ) : (
          <ValueRow icon={<UserRound className="text-muted-foreground size-3.5" />}>{t("noAssignee")}</ValueRow>
        )}
      </Property>

      <Property label={t("fields.group")}>
        {(close) =>
          options.clients.map((client) => (
            <OptionButton
              key={client.id}
              selected={issue.client?.id === client.id}
              onClick={() => {
                onSave({ clientId: client.id }, { client: { id: client.id, name: client.name } });
                close();
              }}
            >
              <Building2 className="text-muted-foreground size-3.5" />
              {client.name}
            </OptionButton>
          ))
        }
        <ValueRow icon={<Building2 className="text-muted-foreground size-3.5" />}>{issue.client?.name ?? "—"}</ValueRow>
      </Property>

      <Property label={t("columns.recurring")}>
        {(close) => <RecurrenceEditor issue={issue} options={options} onSave={onSave} onDone={close} />}
        {issue.recurrence ? (
          <div className="space-y-1">
            <ValueRow icon={<Repeat className="text-muted-foreground size-3.5" />}>
              <span>{t(`frequency.${issue.recurrence.frequency}`)}</span>
              {issue.recurrence.repeatUntil ? (
                <span className="text-muted-foreground">
                  · {t("fields.repeatUntil")} {issue.recurrence.repeatUntil}
                </span>
              ) : null}
            </ValueRow>
            {issue.recurrence.offer ? (
              <a
                href={`/offers/${issue.recurrence.offer.id}`}
                target="_blank"
                rel="noopener noreferrer"
                className="text-muted-foreground hover:text-foreground block truncate pl-5.5 text-xs underline-offset-2 hover:underline"
              >
                {issue.recurrence.offer.label}
              </a>
            ) : null}
          </div>
        ) : (
          <ValueRow icon={<Layers3 className="text-muted-foreground size-3.5" />}>{t("frequency.none")}</ValueRow>
        )}
      </Property>
    </div>
  );
}

const initials = (name: string) =>
  name
    .split(/[\s@.]+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]!.toUpperCase())
    .join("");

// A labelled property with a "+" popover to change it. The first child is a
// render function for the popover's options; the rest shows the value.
function Property({
  label,
  children,
}: {
  label: string;
  children: [(close: () => void) => React.ReactNode, React.ReactNode];
}) {
  const t = useTranslations("Tasks");
  const [open, setOpen] = useState(false);
  const [renderOptions, value] = children;
  return (
    <div>
      <div className="mb-1.5 flex items-center justify-between">
        <Label>{label}</Label>
        <Popover open={open} onOpenChange={setOpen}>
          <PopoverTrigger
            render={
              <Button
                variant="ghost"
                size="icon-sm"
                aria-label={t("dialog.change", { field: label })}
                className="text-muted-foreground size-6"
              />
            }
          >
            <Plus className="size-4" />
          </PopoverTrigger>
          <PopoverContent align="end" className="max-h-72 w-56 gap-0.5 overflow-y-auto p-1.5">
            {renderOptions(() => setOpen(false))}
          </PopoverContent>
        </Popover>
      </div>
      {value}
    </div>
  );
}

// The recurring rule, edited and saved as a whole: frequency, the offer it
// is tied to (accepted offers, this task's client first), and repeat until.
function RecurrenceEditor({
  issue,
  options,
  onSave,
  onDone,
}: {
  issue: ProjectIssue;
  options: TaskFormOptions;
  onSave: (patch: TaskPatch, optimistic: Partial<ProjectIssue>) => void;
  onDone: () => void;
}) {
  const t = useTranslations("Tasks");
  const [frequency, setFrequency] = useState<TaskFrequency>(issue.recurrence?.frequency ?? "none");
  const [offerId, setOfferId] = useState<number | null>(issue.recurrence?.offer?.id ?? null);
  const [repeatUntil, setRepeatUntil] = useState(issue.recurrence?.repeatUntil ?? "");
  const recurring = frequency !== "none";
  const offers = [...options.offers].sort(
    (a, b) => Number(b.clientId === issue.client?.id) - Number(a.clientId === issue.client?.id),
  );
  const error = !recurring
    ? null
    : !offerId
      ? t("errors.offer")
      : repeatUntil && repeatUntil < issue.dueDate
        ? t("errors.repeatUntil")
        : null;

  const submit = () => {
    if (error) return;
    const offer = offers.find((item) => item.id === offerId);
    onSave(
      { frequency, offerId: recurring ? offerId : null, repeatUntil: recurring ? repeatUntil : "" },
      {
        recurrence: recurring
          ? { frequency, offer: offer ? { id: offer.id, label: offer.label } : null, repeatUntil }
          : null,
      },
    );
    onDone();
  };

  return (
    <div className="flex flex-col gap-3 p-1">
      <div className="space-y-1.5">
        <Label htmlFor="task-dialog-frequency">{t("fields.frequency")}</Label>
        <select
          id="task-dialog-frequency"
          value={frequency}
          onChange={(event) => setFrequency(event.target.value as TaskFrequency)}
          className="border-input h-8 w-full rounded-lg border bg-transparent px-2 text-sm dark:bg-input/30"
        >
          {ISSUE_FREQUENCY_OPTIONS.map((value) => (
            <option key={value} value={value}>
              {t(`frequency.${value}`)}
            </option>
          ))}
        </select>
      </div>
      {recurring ? (
        <>
          <div className="space-y-1.5">
            <Label htmlFor="task-dialog-offer">{t("fields.offer")}</Label>
            <select
              id="task-dialog-offer"
              value={offerId ?? ""}
              onChange={(event) => setOfferId(event.target.value ? Number(event.target.value) : null)}
              className="border-input h-8 w-full rounded-lg border bg-transparent px-2 text-sm dark:bg-input/30"
            >
              <option value="">{t("form.selectPlaceholder")}</option>
              {offers.map((offer) => (
                <option key={offer.id} value={offer.id}>
                  {offer.label}
                </option>
              ))}
            </select>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="task-dialog-repeat-until">{t("fields.repeatUntil")}</Label>
            <Input
              id="task-dialog-repeat-until"
              type="date"
              value={repeatUntil}
              min={issue.dueDate}
              onChange={(event) => setRepeatUntil(event.target.value)}
            />
          </div>
        </>
      ) : null}
      {error ? <p className="text-destructive text-xs">{error}</p> : null}
      <Button size="sm" onClick={submit} disabled={Boolean(error)}>
        {t("form.save")}
      </Button>
    </div>
  );
}

function OptionButton({
  selected,
  disabled = false,
  onClick,
  children,
}: {
  selected: boolean;
  disabled?: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      aria-pressed={selected}
      disabled={disabled}
      onClick={onClick}
      className={cn(
        "hover:bg-muted focus-visible:bg-muted flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-sm outline-none disabled:cursor-not-allowed disabled:opacity-60",
        selected && "font-medium",
      )}
    >
      {children}
      {selected ? <Check className="ml-auto size-3.5" aria-hidden="true" /> : null}
    </button>
  );
}

function ValueRow({
  icon,
  children,
  className,
}: {
  icon: React.ReactNode;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("flex min-w-0 items-center gap-2 py-1 text-xs", className)}>
      {icon}
      {children}
    </div>
  );
}

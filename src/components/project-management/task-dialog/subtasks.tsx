"use client";

import { ListChecks, Plus, X } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState } from "react";

import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import type { TaskSubtask } from "@/lib/tasks";
import { cn } from "@/lib/utils";

// ---------------------------------------------------------------------------
// Subtasks — a checklist inside the task (task dialog, left column)
// ---------------------------------------------------------------------------
//
// Every change hands the whole list to onChange, which saves it at once.
// Titles are edited in place and saved on blur / Enter.

const newId = () =>
  typeof crypto !== "undefined" && "randomUUID" in crypto
    ? crypto.randomUUID()
    : `st-${Date.now()}-${Math.random().toString(36).slice(2)}`;

export function TaskSubtasks({
  subtasks,
  onChange,
}: {
  subtasks: TaskSubtask[];
  onChange: (next: TaskSubtask[]) => void;
}) {
  const t = useTranslations("Tasks");
  const [draft, setDraft] = useState("");
  const [adding, setAdding] = useState(false);
  const doneCount = subtasks.filter((item) => item.done).length;

  const add = () => {
    const title = draft.trim();
    if (!title) return;
    onChange([...subtasks, { id: newId(), title, done: false }]);
    setDraft("");
  };

  const update = (id: string, change: Partial<TaskSubtask>) =>
    onChange(subtasks.map((item) => (item.id === id ? { ...item, ...change } : item)));

  return (
    <section aria-labelledby="task-subtasks-heading" className="mb-4">
      <div className="flex items-center justify-between border-b py-2">
        <h3 id="task-subtasks-heading" className="text-sm font-medium">
          {t("subtasks.title")}
        </h3>
        <div className="text-muted-foreground flex items-center gap-2">
          <ListChecks className="size-4" aria-hidden="true" />
          {subtasks.length > 0 ? (
            <span className="bg-muted text-foreground inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium tabular-nums">
              {doneCount}/{subtasks.length}
            </span>
          ) : null}
          <Button
            variant="ghost"
            size="icon-sm"
            className="size-6"
            aria-label={t("subtasks.add")}
            onClick={() => setAdding(true)}
          >
            <Plus className="size-4" />
          </Button>
        </div>
      </div>

      {subtasks.length > 0 ? (
        <>
          <div className="bg-muted mt-2 h-1 overflow-hidden rounded-full" aria-hidden="true">
            <div
              className="h-full rounded-full bg-emerald-500 transition-[width] duration-300"
              style={{ width: `${(doneCount / subtasks.length) * 100}%` }}
            />
          </div>
          <ul className="mt-1">
            {subtasks.map((item) => (
              <SubtaskRow
                key={item.id}
                item={item}
                onToggle={(done) => update(item.id, { done })}
                onRename={(title) => update(item.id, { title })}
                onRemove={() => onChange(subtasks.filter((other) => other.id !== item.id))}
              />
            ))}
          </ul>
        </>
      ) : null}

      {adding || subtasks.length === 0 ? (
        <form
          className="mt-1 flex items-center gap-2 py-1"
          onSubmit={(event) => {
            event.preventDefault();
            add();
          }}
        >
          <Plus className="text-muted-foreground size-4 shrink-0" aria-hidden="true" />
          <input
            value={draft}
            autoFocus={adding}
            onChange={(event) => setDraft(event.target.value)}
            onBlur={() => {
              add();
              setAdding(false);
            }}
            onKeyDown={(event) => {
              if (event.key === "Escape") {
                setDraft("");
                setAdding(false);
                event.stopPropagation();
              }
            }}
            maxLength={500}
            placeholder={t("subtasks.placeholder")}
            aria-label={t("subtasks.placeholder")}
            className="placeholder:text-muted-foreground h-7 min-w-0 flex-1 bg-transparent text-sm outline-none"
          />
        </form>
      ) : null}
    </section>
  );
}

function SubtaskRow({
  item,
  onToggle,
  onRename,
  onRemove,
}: {
  item: TaskSubtask;
  onToggle: (done: boolean) => void;
  onRename: (title: string) => void;
  onRemove: () => void;
}) {
  const t = useTranslations("Tasks");
  const [title, setTitle] = useState(item.title);
  const [syncedTitle, setSyncedTitle] = useState(item.title);
  if (syncedTitle !== item.title) {
    setSyncedTitle(item.title);
    setTitle(item.title);
  }

  const commit = () => {
    const value = title.trim();
    if (!value) setTitle(item.title);
    else if (value !== item.title) onRename(value);
  };

  return (
    <li className="group/subtask flex items-center gap-2 rounded-md py-1 pr-1 transition-colors hover:bg-zinc-50 dark:hover:bg-zinc-900">
      <Checkbox
        checked={item.done}
        onCheckedChange={(checked) => onToggle(Boolean(checked))}
        aria-label={item.done ? t("markOpen") : t("markDone")}
        className="ml-0.5"
      />
      <input
        value={title}
        onChange={(event) => setTitle(event.target.value)}
        onBlur={commit}
        onKeyDown={(event) => {
          if (event.key === "Enter") event.currentTarget.blur();
          if (event.key === "Escape") {
            setTitle(item.title);
            event.stopPropagation();
          }
        }}
        maxLength={500}
        aria-label={t("subtasks.title")}
        className={cn(
          "h-7 min-w-0 flex-1 bg-transparent text-sm outline-none",
          item.done && "text-muted-foreground",
        )}
      />
      <Button
        variant="ghost"
        size="icon-sm"
        aria-label={t("subtasks.remove")}
        onClick={onRemove}
        className="size-6 opacity-100 sm:opacity-0 sm:group-focus-within/subtask:opacity-100 sm:group-hover/subtask:opacity-100"
      >
        <X className="size-3.5" />
      </Button>
    </li>
  );
}

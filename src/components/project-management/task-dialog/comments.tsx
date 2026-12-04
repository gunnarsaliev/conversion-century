"use client";

import { Copy, Link as LinkIcon, MessageSquare, MoreVertical, SendHorizontal, Smile, Trash2 } from "lucide-react";
import { useFormatter, useTranslations } from "next-intl";
import { useEffect, useState, useTransition } from "react";
import { toast } from "sonner";

import {
  addTaskComment,
  deleteTaskComment,
  getTaskComments,
  toggleCommentReaction,
} from "@/app/[locale]/(frontend)/dashboard/tasks/comment-actions";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { InputGroup, InputGroupAddon, InputGroupButton, InputGroupInput } from "@/components/ui/input-group";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Skeleton } from "@/components/ui/skeleton";
import { COMMENT_REACTIONS, type CommentPerson, type TaskCommentItem } from "@/lib/task-comments";
import { cn } from "@/lib/utils";

// ---------------------------------------------------------------------------
// Task comments — adapted from the shadcn-admin todo dialog
// ---------------------------------------------------------------------------
//
// Loaded when the dialog opens; added, deleted and reacted to through the
// comment Server Actions. Only your own comments can be deleted (admins may
// delete any through /admin).

const hoverActionClassName = cn(
  "size-7 transition-all duration-200 ease-out motion-reduce:transition-none",
  "sm:-translate-x-2 sm:scale-50 sm:opacity-0",
  "group-hover/comment:translate-x-0 group-hover/comment:scale-100 group-hover/comment:opacity-100",
  "group-focus-within/comment:translate-x-0 group-focus-within/comment:scale-100 group-focus-within/comment:opacity-100",
  "data-popup-open:translate-x-0 data-popup-open:scale-100 data-popup-open:opacity-100",
);

function PersonAvatar({ person }: { person: CommentPerson | null }) {
  return (
    <Avatar className="size-7 shrink-0">
      {person?.avatar ? <AvatarImage src={person.avatar} alt={person.name} /> : null}
      <AvatarFallback className="text-[10px] font-medium">{person?.initials ?? "?"}</AvatarFallback>
    </Avatar>
  );
}

// Comments already loaded, per task: reopening a task shows them at once
// while a fresh copy loads in the background.
const commentCache = new Map<number, TaskCommentItem[]>();

// Applies the signed-in user's reaction toggle locally (same rule as the
// server: same emoji removes it, another emoji replaces it).
function toggleReactionLocally(comment: TaskCommentItem, emoji: string, me: CommentPerson): TaskCommentItem {
  const mine = comment.reactions.find((reaction) => reaction.userIds.includes(me.id));
  const reactions = comment.reactions
    .map((reaction) => {
      const index = reaction.userIds.indexOf(me.id);
      if (index === -1) return reaction;
      return {
        ...reaction,
        userIds: reaction.userIds.filter((id) => id !== me.id),
        names: reaction.names.filter((_, i) => i !== index),
      };
    })
    .filter((reaction) => reaction.userIds.length > 0);
  if (mine?.emoji !== emoji) {
    const existing = reactions.find((reaction) => reaction.emoji === emoji);
    if (existing) {
      existing.userIds = [...existing.userIds, me.id];
      existing.names = [...existing.names, me.name];
    } else {
      reactions.push({ emoji, userIds: [me.id], names: [me.name] });
    }
  }
  return { ...comment, reactions };
}

export function TaskComments({ taskId, currentUser }: { taskId: number; currentUser: CommentPerson | null }) {
  const t = useTranslations("Tasks");
  const format = useFormatter();
  const [comments, setCommentsState] = useState<TaskCommentItem[] | null>(() => commentCache.get(taskId) ?? null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [draft, setDraft] = useState("");
  const [, startTransition] = useTransition();

  // Keep the cache in step with what's shown.
  const setComments = (update: (current: TaskCommentItem[] | null) => TaskCommentItem[] | null) =>
    setCommentsState((current) => {
      const next = update(current);
      if (next) commentCache.set(taskId, next);
      return next;
    });
  const [reactionMenuId, setReactionMenuId] = useState<number | null>(null);

  useEffect(() => {
    let cancelled = false;
    getTaskComments(taskId).then((result) => {
      if (cancelled) return;
      if (result.success) {
        commentCache.set(taskId, result.data);
        setCommentsState(result.data);
      } else setLoadError(result.error);
    });
    return () => {
      cancelled = true;
    };
  }, [taskId]);

  const replace = (updated: TaskCommentItem) =>
    setComments((current) => current?.map((c) => (c.id === updated.id ? updated : c)) ?? current);

  // Shown at once with a temporary (negative) id, swapped for the saved
  // comment when the server answers, removed again if it fails.
  const submit = () => {
    const body = draft.trim();
    if (!body) return;
    const tempId = -Date.now();
    const pending: TaskCommentItem = {
      id: tempId,
      body,
      createdAt: new Date().toISOString(),
      author: currentUser,
      reactions: [],
    };
    setComments((current) => [...(current ?? []), pending]);
    setDraft("");
    startTransition(async () => {
      const result = await addTaskComment(taskId, body);
      if (!result.success) {
        toast.error(result.error);
        setComments((current) => current?.filter((c) => c.id !== tempId) ?? current);
        setDraft((value) => value || body);
        return;
      }
      setComments((current) => current?.map((c) => (c.id === tempId ? result.data : c)) ?? current);
    });
  };

  const remove = (comment: TaskCommentItem) => {
    const before = comments;
    setComments((current) => current?.filter((c) => c.id !== comment.id) ?? current);
    startTransition(async () => {
      const result = await deleteTaskComment(comment.id);
      if (!result.success) {
        toast.error(result.error);
        setComments(() => before);
      }
    });
  };

  const react = (comment: TaskCommentItem, emoji: string) => {
    setReactionMenuId(null);
    if (!currentUser || comment.id < 0) return;
    replace(toggleReactionLocally(comment, emoji, currentUser));
    startTransition(async () => {
      const result = await toggleCommentReaction(comment.id, emoji);
      if (result.success) replace(result.data);
      else {
        toast.error(result.error);
        replace(comment);
      }
    });
  };

  const copy = async (text: string, message: string) => {
    await navigator.clipboard.writeText(text);
    toast.success(message);
  };

  const formatTime = (iso: string) => {
    const date = new Date(iso);
    const now = new Date();
    const time = format.dateTime(date, { hour: "numeric", minute: "2-digit" });
    const yesterday = new Date(now);
    yesterday.setDate(now.getDate() - 1);
    if (date.toDateString() === now.toDateString()) return `${t("comments.today")}, ${time}`;
    if (date.toDateString() === yesterday.toDateString()) return `${t("comments.yesterday")}, ${time}`;
    return format.dateTime(date, { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });
  };

  return (
    <section aria-labelledby="task-comments-heading" className="flex flex-1 flex-col gap-4">
      <div className="flex items-center justify-between border-b py-2">
        <h3 id="task-comments-heading" className="text-sm font-medium">
          {t("comments.title")}
        </h3>
        <div className="text-muted-foreground flex items-center gap-2">
          <MessageSquare className="size-4" aria-hidden="true" />
          {comments && comments.length > 0 ? (
            <span className="bg-muted text-foreground inline-flex items-center justify-center rounded-full px-2.5 py-0.5 text-xs font-medium">
              {comments.length}
            </span>
          ) : null}
        </div>
      </div>

      {comments === null && !loadError ? (
        <div className="space-y-4" aria-busy="true">
          {[0, 1].map((key) => (
            <div key={key} className="flex gap-3">
              <Skeleton className="size-7 rounded-full" />
              <div className="flex-1 space-y-2">
                <Skeleton className="h-3 w-32" />
                <Skeleton className="h-3 w-full" />
              </div>
            </div>
          ))}
        </div>
      ) : loadError ? (
        <p className="text-destructive text-sm">{loadError}</p>
      ) : comments && comments.length === 0 ? (
        <p className="text-muted-foreground text-sm">{t("comments.empty")}</p>
      ) : (
        <ul className="space-y-5">
          {comments?.map((comment) => {
            const isMine = comment.author?.id === currentUser?.id;
            return (
              <li
                key={comment.id}
                id={`comment-${comment.id}`}
                aria-busy={comment.id < 0}
                className={cn("group/comment flex gap-3 transition-opacity", comment.id < 0 && "opacity-60")}
              >
                <PersonAvatar person={comment.author} />
                <div className="min-w-0 flex-1">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex min-w-0 flex-wrap items-baseline gap-x-2">
                      <span className="text-sm font-medium">{comment.author?.name ?? t("comments.unknown")}</span>
                      <time dateTime={comment.createdAt} className="text-muted-foreground text-xs">
                        {formatTime(comment.createdAt)}
                      </time>
                    </div>
                    <div className={cn("-mt-1 flex shrink-0 items-center gap-1", comment.id < 0 && "invisible")}>
                      <Popover
                        open={reactionMenuId === comment.id}
                        onOpenChange={(open) => setReactionMenuId(open ? comment.id : null)}
                      >
                        <PopoverTrigger
                          render={
                            <Button
                              variant="ghost"
                              size="icon"
                              aria-label={t("comments.react")}
                              className={hoverActionClassName}
                            />
                          }
                        >
                          <Smile className="size-4" />
                        </PopoverTrigger>
                        <PopoverContent align="end" className="w-auto flex-row gap-1 p-1.5">
                          {COMMENT_REACTIONS.map((emoji) => (
                            <button
                              key={emoji}
                              type="button"
                              onClick={() => react(comment, emoji)}
                              className="hover:bg-muted focus-visible:ring-ring/50 flex size-8 items-center justify-center rounded-md text-lg outline-none focus-visible:ring-3"
                            >
                              {emoji}
                            </button>
                          ))}
                        </PopoverContent>
                      </Popover>

                      <DropdownMenu>
                        <DropdownMenuTrigger
                          render={
                            <Button
                              variant="ghost"
                              size="icon"
                              aria-label={t("comments.actions")}
                              className={hoverActionClassName}
                            />
                          }
                        >
                          <MoreVertical className="size-4" />
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end" className="w-40">
                          <DropdownMenuItem onClick={() => copy(comment.body, t("comments.copied"))}>
                            <Copy />
                            {t("comments.copyText")}
                          </DropdownMenuItem>
                          <DropdownMenuItem
                            onClick={() =>
                              copy(
                                `${window.location.origin}${window.location.pathname}?task=${taskId}#comment-${comment.id}`,
                                t("comments.linkCopied"),
                              )
                            }
                          >
                            <LinkIcon />
                            {t("comments.copyLink")}
                          </DropdownMenuItem>
                          {isMine ? (
                            <DropdownMenuItem variant="destructive" onClick={() => remove(comment)}>
                              <Trash2 />
                              {t("delete")}
                            </DropdownMenuItem>
                          ) : null}
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </div>
                  </div>

                  <p className="text-sm break-words whitespace-pre-wrap">{comment.body}</p>

                  {comment.reactions.length > 0 && (
                    <div className="flex flex-wrap gap-1.5 pt-2">
                      {comment.reactions.map((reaction) => {
                        const reacted = currentUser ? reaction.userIds.includes(currentUser.id) : false;
                        return (
                          <button
                            key={reaction.emoji}
                            type="button"
                            title={reaction.names.join(", ")}
                            aria-pressed={reacted}
                            onClick={() => react(comment, reaction.emoji)}
                            className={cn(
                              "animate-in zoom-in-50 flex items-center gap-1 rounded-full border px-2 py-0.5 text-xs transition-colors duration-200 motion-reduce:animate-none",
                              reacted
                                ? "border-blue-500 bg-blue-50 text-blue-700 dark:bg-blue-950 dark:text-blue-300"
                                : "hover:bg-muted border-transparent bg-zinc-100 dark:bg-zinc-800",
                            )}
                          >
                            <span>{reaction.emoji}</span>
                            {reaction.userIds.length > 1 ? (
                              <span className="font-medium tabular-nums">{reaction.userIds.length}</span>
                            ) : null}
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}

      {/* Add comment */}
      <form
        className="mt-auto flex items-center gap-2 pt-2"
        onSubmit={(event) => {
          event.preventDefault();
          submit();
        }}
      >
        <PersonAvatar person={currentUser} />
        <InputGroup className="flex-1 overflow-hidden rounded-full bg-white dark:bg-input/30">
          <InputGroupInput
            value={draft}
            onChange={(event) => setDraft(event.target.value)}
            placeholder={t("comments.placeholder")}
            aria-label={t("comments.placeholder")}
            maxLength={5000}
            className="text-sm"
          />
          <InputGroupAddon align="inline-end">
            <InputGroupButton
              type="submit"
              size="icon-sm"
              variant="ghost"
              disabled={!draft.trim()}
              aria-label={t("comments.send")}
            >
              <SendHorizontal className="size-4" />
            </InputGroupButton>
          </InputGroupAddon>
        </InputGroup>
      </form>
    </section>
  );
}

"use server";

import { getPayload } from "payload";
import config from "@payload-config";
import { z } from "zod";

import { getDashboardUser } from "@/lib/dashboard-auth";
import { getDashboardTranslations } from "@/lib/dashboard-locale";
import { COMMENT_REACTIONS, toCommentItem, type TaskCommentItem } from "@/lib/task-comments";

// ---------------------------------------------------------------------------
// Task comments (Server Actions) — read, add, delete, react
// ---------------------------------------------------------------------------
//
// Writes run with the signed-in user and overrideAccess: false, so the
// collection's rules apply (only the author or an admin deletes a comment).

type Result<T> = { success: true; data: T } | { success: false; error: string };

async function teamMember() {
  const user = await getDashboardUser();
  // Only team members (not MCP API keys, which Payload's types also allow).
  return user?.collection === "users" ? user : null;
}

const idSchema = z.number().int().positive();

async function getTaskComments(taskId: number): Promise<Result<TaskCommentItem[]>> {
  const t = await getDashboardTranslations("Tasks");
  const user = await teamMember();
  if (!user) return { success: false, error: t("errors.signedOut") };
  if (!idSchema.safeParse(taskId).success) return { success: false, error: t("errors.invalid") };

  try {
    const payload = await getPayload({ config });
    const { docs } = await payload.find({
      collection: "task-comments",
      where: { task: { equals: taskId } },
      sort: "createdAt",
      depth: 2,
      pagination: false,
      user,
      overrideAccess: false,
    });
    return { success: true, data: docs.map(toCommentItem) };
  } catch {
    return { success: false, error: t("comments.errors.load") };
  }
}

async function addTaskComment(taskId: number, body: string): Promise<Result<TaskCommentItem>> {
  const t = await getDashboardTranslations("Tasks");
  const user = await teamMember();
  if (!user) return { success: false, error: t("errors.signedOut") };
  const parsed = z
    .object({ taskId: idSchema, body: z.string().trim().min(1).max(5000) })
    .safeParse({ taskId, body });
  if (!parsed.success) return { success: false, error: t("comments.errors.empty") };

  try {
    const payload = await getPayload({ config });
    const doc = await payload.create({
      collection: "task-comments",
      data: { task: parsed.data.taskId, body: parsed.data.body, author: user.id },
      depth: 2,
      user,
      overrideAccess: false,
    });
    return { success: true, data: toCommentItem(doc) };
  } catch {
    return { success: false, error: t("comments.errors.add") };
  }
}

async function deleteTaskComment(id: number): Promise<Result<null>> {
  const t = await getDashboardTranslations("Tasks");
  const user = await teamMember();
  if (!user) return { success: false, error: t("errors.signedOut") };
  if (!idSchema.safeParse(id).success) return { success: false, error: t("errors.invalid") };

  try {
    const payload = await getPayload({ config });
    await payload.delete({ collection: "task-comments", id, user, overrideAccess: false });
    return { success: true, data: null };
  } catch {
    return { success: false, error: t("comments.errors.delete") };
  }
}

// One reaction per user per comment: the same emoji removes it, another
// emoji replaces it. Anyone signed in may react, so this bypasses the
// author-only update rule but only ever touches the caller's own reaction.
async function toggleCommentReaction(id: number, emoji: string): Promise<Result<TaskCommentItem>> {
  const t = await getDashboardTranslations("Tasks");
  const user = await teamMember();
  if (!user) return { success: false, error: t("errors.signedOut") };
  if (!idSchema.safeParse(id).success || !(COMMENT_REACTIONS as readonly string[]).includes(emoji)) {
    return { success: false, error: t("errors.invalid") };
  }

  try {
    const payload = await getPayload({ config });
    const doc = await payload.findByID({ collection: "task-comments", id, depth: 0 });
    const reactions = (doc.reactions ?? []).map((r) => ({
      emoji: r.emoji,
      user: typeof r.user === "object" ? r.user.id : r.user,
    }));
    const mine = reactions.find((r) => r.user === user.id);
    const others = reactions.filter((r) => r.user !== user.id);
    const next = mine?.emoji === emoji ? others : [...others, { emoji, user: user.id }];

    const updated = await payload.update({
      collection: "task-comments",
      id,
      data: { reactions: next },
      depth: 2,
      overrideAccess: true,
    });
    return { success: true, data: toCommentItem(updated) };
  } catch {
    return { success: false, error: t("comments.errors.react") };
  }
}

export { addTaskComment, deleteTaskComment, getTaskComments, toggleCommentReaction };

import type { Media, TaskComment, User } from "../../payload-types";

// ---------------------------------------------------------------------------
// Task comments — flat shape for the task details dialog
// ---------------------------------------------------------------------------

export const COMMENT_REACTIONS = ["👍", "🎉", "❤️", "👀", "✅", "😄"] as const;

export type CommentPerson = { id: number; name: string; initials: string; avatar: string | null };

export type TaskCommentItem = {
  id: number;
  body: string;
  // ISO timestamp
  createdAt: string;
  author: CommentPerson | null;
  reactions: { emoji: string; userIds: number[]; names: string[] }[];
};

const nameOf = (user: Pick<User, "firstName" | "lastName" | "email">) =>
  [user.firstName, user.lastName].filter(Boolean).join(" ") || user.email;

const initialsOf = (name: string) =>
  name
    .split(/[\s@.]+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]!.toUpperCase())
    .join("");

export function toPerson(user: User | number | null | undefined): CommentPerson | null {
  if (!user || typeof user !== "object") return null;
  const name = nameOf(user);
  const avatar =
    user.profileImage && typeof user.profileImage === "object"
      ? ((user.profileImage as Media).url ?? null)
      : null;
  return { id: user.id, name, initials: initialsOf(name), avatar };
}

// Groups reactions by emoji, in first-used order. Needs `reactions.user`
// populated (depth ≥ 1) for names; ids work either way.
export function toCommentItem(doc: TaskComment): TaskCommentItem {
  const groups = new Map<string, { userIds: number[]; names: string[] }>();
  for (const reaction of doc.reactions ?? []) {
    const user = reaction.user;
    const id = typeof user === "object" ? user.id : user;
    const name = typeof user === "object" ? nameOf(user) : String(user);
    const group = groups.get(reaction.emoji) ?? { userIds: [], names: [] };
    group.userIds.push(id);
    group.names.push(name);
    groups.set(reaction.emoji, group);
  }
  return {
    id: doc.id,
    body: doc.body,
    createdAt: doc.createdAt,
    author: toPerson(doc.author as User | number),
    reactions: [...groups].map(([emoji, group]) => ({ emoji, ...group })),
  };
}

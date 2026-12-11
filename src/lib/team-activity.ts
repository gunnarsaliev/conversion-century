import { getPayload } from "payload";
import config from "@payload-config";

import { docPathFromSlugs } from "@/lib/seo/pages";
import type { Locale } from "@/lib/seo/site";

// ---------------------------------------------------------------------------
// What each team member has written, prepared and is working on
// ---------------------------------------------------------------------------
//
// Counts for the quick view on /dashboard/team, for everyone at once instead
// of several queries per person.

export type TeamMemberPost = {
  id: number;
  title: string;
  // The public page; null for drafts.
  href: string | null;
};

export type TeamMemberActivity = {
  // Newest first.
  posts: TeamMemberPost[];
  openTasks: number;
  doneTasks: number;
  offers: number;
  acceptedOffers: number;
  comments: number;
};

const idOf = (value: unknown) =>
  value && typeof value === "object" ? (value as { id?: number }).id : (value as number | null | undefined);

const textIn = (value: unknown, locale: Locale) =>
  value && typeof value === "object" ? (value as Partial<Record<Locale, string | null>>)[locale] : null;

export async function getTeamActivity(locale: Locale): Promise<(userId: number) => TeamMemberActivity> {
  const payload = await getPayload({ config });
  const all = { depth: 0, pagination: false } as const;
  const [posts, tasks, offers, comments] = await Promise.all([
    payload.find({
      ...all,
      collection: "blog",
      // Both languages: a post may exist in only one of them.
      locale: "all",
      where: { author: { exists: true } },
      sort: "-publishedAt",
      select: { title: true, slug: true, author: true, _status: true },
    }),
    payload.find({ ...all, collection: "tasks", select: { assignees: true, status: true } }),
    payload.find({ ...all, collection: "offers", select: { preparedBy: true, status: true } }),
    payload.find({ ...all, collection: "task-comments", select: { author: true } }),
  ]);

  const byUser = new Map<number, TeamMemberActivity>();
  const activityOf = (userId: number) => {
    let activity = byUser.get(userId);
    if (!activity) {
      activity = { posts: [], openTasks: 0, doneTasks: 0, offers: 0, acceptedOffers: 0, comments: 0 };
      byUser.set(userId, activity);
    }
    return activity;
  };

  for (const post of posts.docs) {
    const author = idOf(post.author);
    if (!author) continue;
    const paths = docPathFromSlugs("/blog", post.slug, post.id);
    const other: Locale = locale === "en" ? "bg" : "en";
    const shown = paths[locale] ? locale : other;
    const path = paths[shown];
    activityOf(author).posts.push({
      id: post.id,
      title: textIn(post.title, shown) || textIn(post.title, locale) || textIn(post.title, other) || `#${post.id}`,
      href: post._status === "published" && path ? (shown === "bg" ? `/bg${path}` : path) : null,
    });
  }
  for (const task of tasks.docs) {
    for (const assignee of task.assignees ?? []) {
      const id = idOf(assignee);
      if (id) activityOf(id)[task.status === "done" ? "doneTasks" : "openTasks"] += 1;
    }
  }
  for (const offer of offers.docs) {
    const id = idOf(offer.preparedBy);
    if (!id) continue;
    activityOf(id).offers += 1;
    if (offer.status === "accepted") activityOf(id).acceptedOffers += 1;
  }
  for (const comment of comments.docs) {
    const id = idOf(comment.author);
    if (id) activityOf(id).comments += 1;
  }

  return activityOf;
}

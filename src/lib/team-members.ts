import { getPayload } from "payload";
import config from "@payload-config";

import { cmsCache } from "@/lib/cms/cache";
import { authorPath } from "@/lib/seo/site";

// Featured members are shown first on the team page, in this exact order.
export const FEATURED_TEAM_IDS = [2, 5, 3, 1];

export type TeamMember = {
  id: number;
  name: string;
  role: string;
  image: string;
  /** Their author page, if they have a published post (it 404s otherwise). */
  authorHref?: string;
};

// Team members with a profile photo, read from the `users` collection.
// Users' `read` access is gated to logged-in users; the local API bypasses
// it, so only the public fields (name, job title, photo) are returned.
//
// Job titles come in `locale`. With `ids`, returns just those users in that
// order. Without, returns everyone with a photo, featured members first.
// With `activeOnly`, users on leave or inactive are left out.
// Cached across requests.
export const getTeamMembers = async (
  locale: "en" | "bg",
  ids?: readonly number[],
  activeOnly = false,
): Promise<TeamMember[]> => {
  "use cache";
  cmsCache("users", "media", "blog");
  const payload = await getPayload({ config });
  const { docs: posts } = await payload.find({
    collection: "blog",
    where: { _status: { equals: "published" } },
    depth: 0,
    pagination: false,
    select: { author: true },
  });
  const authorIds = new Set(
    posts.map((post) => (typeof post.author === "object" ? post.author?.id : post.author)),
  );
  const { docs } = await payload.find({
    collection: "users",
    locale,
    where: {
      profileImage: { exists: true },
      ...(ids ? { id: { in: ids } } : {}),
      ...(activeOnly ? { status: { equals: "active" } } : {}),
    },
    select: {
      firstName: true,
      lastName: true,
      slug: true,
      email: true,
      jobTitle: true,
      profileImage: true,
    },
    // The media doc is populated in full on purpose: its `url` is built
    // from `filename`/`prefix` by the R2 storage adapter.
    depth: 1,
    limit: 100,
  });

  const members = docs.flatMap((user): TeamMember[] =>
    typeof user.profileImage === "object" && user.profileImage?.url
      ? [
          {
            id: user.id,
            name:
              [user.firstName, user.lastName].filter(Boolean).join(" ") ||
              user.email,
            role: user.jobTitle ?? "",
            image: user.profileImage.url,
            ...(authorIds.has(user.id) && { authorHref: authorPath(user) }),
          },
        ]
      : [],
  );

  const order = ids ?? FEATURED_TEAM_IDS;
  return members.sort((a, b) => {
    const aIndex = order.indexOf(a.id);
    const bIndex = order.indexOf(b.id);
    if (aIndex === -1 && bIndex === -1) return 0;
    if (aIndex === -1) return 1;
    if (bIndex === -1) return -1;
    return aIndex - bIndex;
  });
};

import { getPayload, type Where } from "payload";
import config from "@payload-config";

import { BLOG_CATEGORIES } from "@/lib/blog-categories";
import { PAGE_SIZE } from "@/lib/pagination";
import { routing } from "@/i18n/routing";
import { authorPath } from "@/lib/seo/site";
import { translated } from "@/utilities/findByLocalizedSlug";
import { cmsCache } from "./cache";

// How many ?page= pages each paginated listing has, keyed by
// "<locale>/<internal path>" ("bg/blog/link-building"), for src/proxy.ts to
// answer pages past the last one with a real 404 (the listing's own
// notFound() streams under a 200). The filters match the listings' queries
// in blog/blog-listing.tsx, events-and-media/page.tsx and authors/author-page.tsx.
export async function getListingPageCounts() {
  "use cache";
  cmsCache("blog", "events", "users");
  const payload = await getPayload({ config });
  const published = { ...translated, _status: { equals: "published" } } satisfies Where;
  const pages = (total: number) => Math.max(1, Math.ceil(total / PAGE_SIZE));

  const entries = await Promise.all(
    routing.locales.flatMap((locale) => {
      const count = async (key: string, collection: "blog" | "events", where: Where) => {
        const { totalDocs } = await payload.count({ collection, locale, where });
        return [`${locale}/${key}`, pages(totalDocs)] as const;
      };
      return [
        count("blog", "blog", published),
        ...BLOG_CATEGORIES.map((category) =>
          count(`blog/${category}`, "blog", { ...published, categories: { in: [category] } }),
        ),
        count("events-and-media", "events", published),
      ];
    }),
  );

  // Author pages: posts per author in each locale.
  const authorEntries = await Promise.all(
    routing.locales.map(async (locale) => {
      const { docs } = await payload.find({
        collection: "blog",
        locale,
        where: published,
        depth: 1,
        pagination: false,
        select: { author: true },
        populate: { users: { slug: true } },
      });
      const counts = new Map<string, number>();
      for (const post of docs) {
        if (!post.author || typeof post.author !== "object") continue;
        const key = `${locale}${authorPath(post.author)}`;
        counts.set(key, (counts.get(key) ?? 0) + 1);
      }
      return [...counts].map(([key, total]) => [key, pages(total)] as const);
    }),
  );
  return Object.fromEntries([...entries, ...authorEntries.flat()]) as Record<string, number>;
}

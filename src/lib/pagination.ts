import type { Metadata } from "next";
import { notFound } from "next/navigation";

export const PAGE_SIZE = 12;

// Pagination is public as `?page=N`, but the pages read it from a route
// param: src/proxy.ts rewrites `?page=N` (N >= 2) to the listing's internal
// `paged/.../N` route (src/lib/seo/known-routes.ts, pagedPath). Reading
// searchParams would make the page render per request, which streams its
// <title>, description and canonical into <body> for everyone but known
// crawlers, and delays the listing (LCP). Page 1 is the listing's own route.

// The `[page]` param → its number. Only 2 and up: page 1 is the plain URL.
export function pageParam(value: string) {
  if (!/^[1-9]\d*$/.test(value) || value === "1") notFound();
  return Number(value);
}

// generateStaticParams values for pages 2..pageCount, or one placeholder
// (Cache Components needs at least one) that 404s when the listing has a
// single page.
export function pagedParams(pageCount: number | undefined) {
  const count = Math.max(pageCount ?? 1, 2);
  return Array.from({ length: count - 1 }, (_, i) => String(i + 2));
}

// Pages after the first get a self-referencing canonical and a distinct
// title. hreflang is dropped: the other locale's page N can hold different
// items, or not exist at all.
export function paginatedMetadata(
  metadata: Metadata,
  page: number,
  pageLabel: string,
): Metadata {
  if (page <= 1) return metadata;
  const canonical = metadata.alternates?.canonical;
  const url = typeof canonical === "string" ? `${canonical}?page=${page}` : undefined;
  const title =
    typeof metadata.title === "string" ? `${metadata.title} – ${pageLabel}` : metadata.title;
  // The page number goes in the description too, so page N doesn't repeat
  // page 1's description (flagged as duplicate meta descriptions).
  const description =
    typeof metadata.description === "string"
      ? `${pageLabel}: ${metadata.description}`
      : metadata.description;
  return {
    ...metadata,
    title,
    description,
    alternates: { canonical: url },
    openGraph: {
      ...metadata.openGraph,
      ...(typeof title === "string" && { title }),
      ...(description && { description }),
      ...(url && { url }),
    },
    twitter: {
      ...metadata.twitter,
      ...(typeof title === "string" && { title }),
      ...(description && { description }),
    },
  };
}

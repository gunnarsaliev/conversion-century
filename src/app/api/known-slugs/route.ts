import { connection } from 'next/server'

import { BLOG_CATEGORIES } from '@/lib/blog-categories'
import { getListingPageCounts } from '@/lib/cms/page-counts'
import { getPublishedSlugs } from '@/lib/cms/slugs'
import type { KnownRoutes, KnownSlugs, SlugSection } from '@/lib/seo/known-routes'

// GET /api/known-slugs: the published slugs of each CMS detail section, and
// the page count of each paginated listing, for src/proxy.ts to answer
// unknown slugs and out-of-range ?page= with a real 404 (see
// src/lib/seo/known-routes.ts). Public: the sitemap and the listings' own
// pagination show the same.
//
// Each locale's slugs are merged: a Bulgarian page also answers to its
// English slug (findByLocalizedSlug), so the proxy must let those through.

const COLLECTIONS = {
  blog: 'blog',
  'case-studies': 'case-studies',
  careers: 'job-listings',
  'events-and-media': 'events',
  faqs: 'faqs',
  industries: 'industries',
  services: 'services',
  solutions: 'solutions',
} as const satisfies Record<SlugSection, Parameters<typeof getPublishedSlugs>[0]>

export async function GET() {
  // Read per request; getPublishedSlugs is cached and expired on CMS saves,
  // so a newly published page is listed right away.
  await connection()

  const [entries, pages] = await Promise.all([
    Promise.all(
    Object.entries(COLLECTIONS).map(async ([section, collection]) => {
      const [en, bg] = await Promise.all([
        getPublishedSlugs(collection, 'en'),
        getPublishedSlugs(collection, 'bg'),
      ])
      const slugs = new Set([...en, ...bg])
      if (section === 'blog') BLOG_CATEGORIES.forEach((category) => slugs.add(category))
      return [section, [...slugs]] as const
    }),
    ),
    getListingPageCounts(),
  ])

  const body: KnownRoutes = { slugs: Object.fromEntries(entries) as KnownSlugs, pages }
  return Response.json(body, {
    headers: { 'Cache-Control': 'no-store' },
  })
}

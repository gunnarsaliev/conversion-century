import type { MetadataRoute } from 'next'
import { cacheLife, cacheTag } from 'next/cache'
import { getPayload, type Where } from 'payload'
import config from '@payload-config'

import { openJobListings } from '@/lib/cms/jobs'
import { blogCategoryPath, isBlogCategory, type BlogCategory } from '@/lib/blog-categories'
import { STATIC_PAGES, docPathFromSlugs, type StaticPageKey } from '@/lib/seo/pages'
import {
  alternateLanguages,
  authorPath,
  localesOf,
  localizedUrl,
  type Locale,
  type LocalizedPath,
} from '@/lib/seo/site'

const published: Where = { _status: { equals: 'published' } }

// A failing query (e.g. a table missing from the database) must not take the
// whole sitemap — or the build, which prerenders it — down with it. Log it
// and leave those URLs out until the next revalidation.
async function safely<T>(label: string, fn: () => Promise<T[]>): Promise<T[]> {
  try {
    return await fn()
  } catch (error) {
    console.error(
      `[sitemap] skipped ${label}:`,
      error instanceof Error ? error.message : error,
    )
    return []
  }
}

// Collection → detail page base path. `where` hides drafts for collections
// with versions enabled, and expired job listings (a function, as it reads
// the clock when the sitemap is generated).
const DETAIL_COLLECTIONS: Array<{
  collection: 'blog' | 'events' | 'faqs' | 'services' | 'solutions' | 'industries' | 'case-studies' | 'job-listings'
  basePath: string
  where?: Where | (() => Where)
}> = [
  { collection: 'blog', basePath: '/blog', where: published },
  {
    collection: 'events',
    basePath: '/events-and-media',
    where: published,
  },
  { collection: 'services', basePath: '/services', where: published },
  { collection: 'solutions', basePath: '/solutions', where: published },
  {
    collection: 'industries',
    basePath: '/industries',
    where: published,
  },
  { collection: 'case-studies', basePath: '/case-studies' },
  { collection: 'faqs', basePath: '/faqs' },
  { collection: 'job-listings', basePath: '/careers', where: openJobListings },
]

// <lastmod> for the static pages. Pages built from CMS content take the
// newest save in the collections they show (the listing pages, the home and
// about page docs). Pages whose text is in the code take the date it last
// changed: UPDATE THESE DATES when editing src/components/legal/* or the
// booking page.
type StaticSource = 'about-page' | 'home-page' | 'clients' | 'testimonials' | 'users'
type DatedCollection = (typeof DETAIL_COLLECTIONS)[number]['collection'] | StaticSource
const STATIC_LASTMOD: Record<StaticPageKey, DatedCollection[] | string> = {
  home: ['home-page', 'blog', 'case-studies', 'industries', 'clients'],
  about: ['about-page', 'users'],
  services: ['services'],
  solutions: ['solutions'],
  industries: ['industries'],
  caseStudies: ['case-studies'],
  blog: ['blog'],
  faqs: ['faqs'],
  clients: ['clients'],
  reviews: ['testimonials'],
  openPositions: ['job-listings'],
  eventsAndMedia: ['events'],
  bookAConsultation: '2026-11-05',
  termsAndConditions: '2026-12-01',
  privacyPolicy: '2026-11-25',
  cookiePolicy: '2026-11-25',
}

// The newest updatedAt in each collection (published docs only, where the
// collection has drafts), or none if the lookup fails.
async function newestUpdates(
  payload: Awaited<ReturnType<typeof getPayload>>,
): Promise<Partial<Record<DatedCollection, string>>> {
  const filters: Partial<Record<DatedCollection, Where | (() => Where)>> =
    Object.fromEntries(DETAIL_COLLECTIONS.map(({ collection, where }) => [collection, where]))
  const collections = [
    ...new Set(Object.values(STATIC_LASTMOD).filter((v) => typeof v !== 'string').flat()),
  ]
  const dates = await Promise.all(
    collections.map(async (collection) => {
      const where = filters[collection]
      const [doc] = await safely(`lastmod ${collection}`, async () => {
        const { docs } = await payload.find({
          collection,
          depth: 0,
          limit: 1,
          sort: '-updatedAt',
          where: typeof where === 'function' ? where() : where,
          select: { updatedAt: true },
        })
        return docs
      })
      return [collection, doc?.updatedAt] as const
    }),
  )
  return Object.fromEntries(dates.filter(([, date]) => date))
}

function staticLastModified(
  key: StaticPageKey,
  newest: Partial<Record<DatedCollection, string>>,
) {
  const source = STATIC_LASTMOD[key]
  if (typeof source === 'string') return source
  const dates = source.flatMap((collection) => newest[collection] ?? [])
  return dates.length ? dates.reduce((a, b) => (a > b ? a : b)) : undefined
}

// One <url> per existing language version, each listing all alternates
// (hreflang).
function entries(
  path: LocalizedPath,
  lastModified?: string | Date,
): MetadataRoute.Sitemap {
  const languages = alternateLanguages(path)
  return localesOf(path).map((locale) => ({
    url: localizedUrl(path, locale),
    lastModified,
    alternates: { languages },
  }))
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  'use cache'
  // Daily, since open job listings depend on the date. The collection tags
  // refresh it as soon as a doc is published, unpublished or renamed (see
  // src/lib/cms/revalidate.ts), instead of serving a stale list.
  cacheLife('days')
  cacheTag(
    'sitemap',
    ...DETAIL_COLLECTIONS.map(({ collection }) => collection),
    'users',
    'home-page',
    'about-page',
    'clients',
    'testimonials',
  )
  const payload = await getPayload({ config })

  const newest = await newestUpdates(payload)
  const staticEntries = (Object.entries(STATIC_PAGES) as [StaticPageKey, string][]).flatMap(
    ([key, path]) => entries(path, staticLastModified(key, newest)),
  )

  const detailEntries = await Promise.all(
    DETAIL_COLLECTIONS.map(({ collection, basePath, where }) =>
      safely(collection, async () => {
        const { docs } = await payload.find({
          collection,
          locale: 'all',
          depth: 0,
          pagination: false,
          where: typeof where === 'function' ? where() : where,
          select: {
            slug: true,
            updatedAt: true,
            ...(collection !== 'job-listings' &&
              collection !== 'faqs' && { meta: { noindex: true } }),
          },
        })
        return docs
          // Job listings have no SEO group; FAQs have no noindex.
          .filter(
            (doc) =>
              !('meta' in doc && (doc.meta as { noindex?: boolean | null } | undefined)?.noindex),
          )
          .flatMap((doc) =>
            entries(docPathFromSlugs(basePath, doc.slug, doc.id), doc.updatedAt),
          )
      }),
    ),
  )

  // Author pages for everyone with at least one published post.
  const posts = await safely('authors', async () => {
    const { docs } = await payload.find({
      collection: 'blog',
      depth: 0,
      pagination: false,
      where: published,
      select: { author: true, updatedAt: true },
    })
    return docs
  })
  const authorUpdatedAt = new Map<string, string>()
  for (const post of posts) {
    const id =
      post.author && typeof post.author === 'object'
        ? post.author.id
        : post.author
    if (id == null) continue
    const key = String(id)
    const previous = authorUpdatedAt.get(key)
    if (!previous || previous < post.updatedAt)
      authorUpdatedAt.set(key, post.updatedAt)
  }
  const authors = await safely('authors', async () => {
    if (!authorUpdatedAt.size) return []
    const { docs } = await payload.find({
      collection: 'users',
      depth: 0,
      pagination: false,
      where: { id: { in: [...authorUpdatedAt.keys()] } },
      select: { slug: true },
    })
    return docs
  })
  const authorEntries = authors.flatMap((author) =>
    entries(authorPath(author), authorUpdatedAt.get(String(author.id))),
  )

  // Category pages, in each locale that has a published post in them.
  const categorized = await safely('blog categories', async () => {
    const { docs } = await payload.find({
      collection: 'blog',
      locale: 'all',
      depth: 0,
      pagination: false,
      where: { ...published, categories: { exists: true } },
      select: { slug: true, categories: true, updatedAt: true },
    })
    return docs
  })
  const categoryPages = new Map<
    BlogCategory,
    { locales: Set<Locale>; updatedAt: string }
  >()
  for (const post of categorized) {
    // With locale 'all', localized fields come back as { en, bg }.
    const slugs = (post.slug ?? {}) as unknown as Partial<Record<Locale, string>>
    const locales = (Object.keys(slugs) as Locale[]).filter((l) => slugs[l])
    for (const category of post.categories ?? []) {
      if (!isBlogCategory(category)) continue
      const page = categoryPages.get(category) ?? {
        locales: new Set<Locale>(),
        updatedAt: post.updatedAt,
      }
      locales.forEach((l) => page.locales.add(l))
      if (page.updatedAt < post.updatedAt) page.updatedAt = post.updatedAt
      categoryPages.set(category, page)
    }
  }
  const categoryEntries = [...categoryPages].flatMap(([category, page]) =>
    entries(
      Object.fromEntries(
        [...page.locales].map((locale) => [locale, blogCategoryPath(category)]),
      ),
      page.updatedAt,
    ),
  )

  return [
    ...staticEntries,
    ...detailEntries.flat(),
    ...authorEntries,
    ...categoryEntries,
  ]
}

// Which public URLs exist, decided in src/proxy.ts before the page renders.
//
// With Cache Components every page streams its prerendered shell first, so a
// notFound() in a page ([...rest] for unknown URLs, a [slug] page for an
// unknown slug) can only render the 404 UI under a 200 status (a soft 404).
// The proxy checks the URL against this table instead and rewrites misses to
// (not-found)/page-not-found, which is served with a real 404.
//
// Paths here are the internal ones after next-intl's rewrite: app folder
// names (/bg/uslugi/x → services/x), without the locale.
//
// KEEP IN SYNC with src/app/[locale]: a top-level folder missing here 404s.

import { isBlogCategory } from '@/lib/blog-categories'
// When unsure, add it to PASS_THROUGH, which leaves the page to decide.

// Sections whose detail pages are CMS docs: the slug must be in the list from
// GET /api/known-slugs (src/app/api/known-slugs/route.ts).
export const SLUG_SECTIONS = [
  'blog',
  'case-studies',
  'careers',
  'events-and-media',
  'faqs',
  'industries',
  'services',
  'solutions',
] as const

export type SlugSection = (typeof SLUG_SECTIONS)[number]
export type KnownSlugs = Record<SlugSection, string[]>

// GET /api/known-slugs's answer: the slugs, and each paginated listing's
// page count keyed "<locale>/<internal path>" (src/lib/cms/page-counts.ts).
export type KnownRoutes = { slugs: KnownSlugs; pages: Record<string, number> }

// Is `?page=` valid for a listing with `pageCount` pages (undefined: not a
// counted listing, which is left to the page)? Same rule as pageParam in
// src/lib/pagination.ts: absent is page 1, otherwise one positive integer.
export function isValidPage(values: string[], pageCount: number | undefined) {
  if (pageCount === undefined || values.length === 0) return true
  if (values.length > 1 || !/^[1-9]\d*$/.test(values[0])) return false
  const page = Number(values[0])
  return page === 1 || page <= pageCount
}

// Sections with a listing page at /<section>. (careers has none: job
// listings are listed on /open-positions.)
const LISTING_SECTIONS = new Set<string>([
  'blog',
  'case-studies',
  'events-and-media',
  'faqs',
  'industries',
  'services',
  'solutions',
])

// Single pages with nothing below them.
const LEAF_PAGES = new Set<string>([
  'about',
  'book-a-consultation',
  'clients',
  'open-positions',
  'page-not-found',
  'reviews',
])

// Not checked here: private sections (login gate, dashboard), sections with
// their own nested routes, and authors (any user slug or id has a page, and
// user slugs aren't published in a public list).
const PASS_THROUGH = new Set<string>([
  'authors',
  'dashboard',
  'docs',
  'legal',
  'login',
  'newsletter',
  'offer',
  'offers',
  'special-offer',
  'testimonials',
])

const isSlugSection = (value: string): value is SlugSection =>
  (SLUG_SECTIONS as readonly string[]).includes(value)

export type RouteCheck =
  | { kind: 'ok' }
  | { kind: 'missing' }
  // The answer depends on whether `slug` is a published doc in `section`.
  | { kind: 'slug'; section: SlugSection; slug: string }

// `segments`: the internal pathname split on '/', without the locale.
export function checkRoute(segments: string[]): RouteCheck {
  const parts = segments.filter(Boolean)
  const [first, second, ...more] = parts

  if (first === undefined) return { kind: 'ok' } // home page
  // The internal routes pagedPath rewrites to; public URLs use ?page=.
  if (parts.includes(PAGED)) return { kind: 'missing' }
  if (PASS_THROUGH.has(first)) return { kind: 'ok' }
  if (LEAF_PAGES.has(first)) return parts.length === 1 ? { kind: 'ok' } : { kind: 'missing' }

  if (isSlugSection(first)) {
    if (second === undefined) {
      return LISTING_SECTIONS.has(first) ? { kind: 'ok' } : { kind: 'missing' }
    }
    if (more.length > 0) return { kind: 'missing' }
    let slug: string
    try {
      slug = decodeURIComponent(second)
    } catch {
      return { kind: 'missing' }
    }
    return { kind: 'slug', section: first, slug }
  }

  return { kind: 'missing' }
}

const PAGED = 'paged'

// The internal route that serves `?page=<page>` (page >= 2) of the listing at
// `segments` (as checkRoute takes them), or null when it isn't a paginated
// listing. The folders live under src/app/[locale]/(site): blog/paged,
// events-and-media/paged, authors/paged. See src/lib/pagination.ts.
export function pagedPath(segments: string[], page: number): string | null {
  const [first, second, ...more] = segments.filter(Boolean)
  if (more.length > 0) return null
  if (first === 'blog') {
    if (second === undefined) return `blog/${PAGED}/all/${page}`
    return isBlogCategory(second) ? `blog/${PAGED}/${second}/${page}` : null
  }
  if (first === 'events-and-media' && second === undefined) {
    return `events-and-media/${PAGED}/${page}`
  }
  if (first === 'authors' && second !== undefined) {
    return `authors/${PAGED}/${second}/${page}`
  }
  return null
}

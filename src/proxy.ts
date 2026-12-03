import createMiddleware from 'next-intl/middleware'
import { NextResponse, type NextFetchEvent, type NextRequest } from 'next/server'

import { routing } from '@/i18n/routing'
import {
  findRedirectRule,
  isAbsoluteUrl,
  type RedirectRule,
} from '@/lib/seo/redirects'
import {
  checkRoute,
  isValidPage,
  pagedPath,
  SLUG_SECTIONS,
  type KnownRoutes,
  type SlugSection,
} from '@/lib/seo/known-routes'

const handleI18nRouting = createMiddleware(routing)

// docs/technical-seo, docs/workflow, and docs/getting-started content is
// split into per-locale folders on disk (docs/<locale>/technical-seo/...,
// docs/<locale>/workflow/..., docs/<locale>/getting-started/...), but URLs
// stay locale-agnostic (/docs/technical-seo/..., /docs/getting-started).
// Rewrite requests for those paths to the folder matching the resolved locale.
const LOCALIZED_DOCS_SECTIONS = ['technical-seo', 'workflow', 'getting-started']

// Site sections that require a signed-in session: client offers are private
// (their pages read through the local API, which bypasses collection access).
// Payload issues its session as a `payload-token` cookie (default
// `${cookiePrefix}-token` name, see payload.config.ts's default
// `cookiePrefix: 'payload'`); its mere presence is enough for this
// route-level gate — the pages themselves still do the authoritative
// `payload.auth()` check server-side where it matters.
const PROTECTED_SECTIONS = ['offers', 'offer', 'special-offer']
const SESSION_COOKIE_NAME = 'payload-token'

// The dashboard's UI language is a per-browser preference (see
// lib/dashboard-locale), not part of the URL, so it lives at one unprefixed
// path. It bypasses next-intl's routing (whose locale detection would
// otherwise redirect /dashboard to /bg/dashboard) and is rewritten straight
// to the default-locale route segment.
const DASHBOARD_PATH = /^\/(?:([a-z]{2})\/)?dashboard(?=\/|$)(.*)$/

// Redirects from Dashboard → SEO → Redirects. The proxy can't use Payload's
// local API, so it reads the public GET /api/seo-redirects list and keeps it
// in memory per instance. Once an instance has a list, requests never wait
// on the lookup: after REDIRECTS_TTL_MS the stale list is still used while a
// refresh runs in the background. Only an instance's first request waits.
// On any error it keeps the last list it had (or none), so a failing lookup
// never blocks the site.
const REDIRECTS_TTL_MS = 5 * 60_000
const LOCALE_PREFIX = /^\/(en|bg)(?=\/|$)/
let redirectRules: { map: Map<string, RedirectRule>; fetchedAt: number } | null = null
let redirectRulesRequest: Promise<Map<string, RedirectRule>> | null = null

function fetchRedirectRules(request: NextRequest) {
  redirectRulesRequest ??= fetch(new URL('/api/seo-redirects', request.url), {
    cache: 'no-store',
    signal: AbortSignal.timeout(3000),
  })
    .then(async (response) => {
      if (!response.ok) throw new Error(`seo-redirects: ${response.status}`)
      const rules = (await response.json()) as RedirectRule[]
      const map = new Map(rules.map((rule) => [rule.from, rule]))
      redirectRules = { map, fetchedAt: Date.now() }
      return map
    })
    .catch(() => {
      // Retry after the TTL rather than on every request.
      const map = redirectRules?.map ?? new Map<string, RedirectRule>()
      redirectRules = { map, fetchedAt: Date.now() }
      return map
    })
    .finally(() => {
      redirectRulesRequest = null
    })
  return redirectRulesRequest
}

async function getRedirectRules(request: NextRequest, event: NextFetchEvent) {
  if (!redirectRules) return fetchRedirectRules(request)
  if (Date.now() - redirectRules.fetchedAt >= REDIRECTS_TTL_MS) {
    // Stale-while-revalidate: refresh for later requests, don't wait for it.
    event.waitUntil(fetchRedirectRules(request))
  }
  return redirectRules.map
}

async function seoRedirect(request: NextRequest, event: NextFetchEvent) {
  const { pathname, search } = request.nextUrl
  const rule = findRedirectRule(await getRedirectRules(request, event), pathname)
  if (!rule) return null

  let destination: URL
  if (isAbsoluteUrl(rule.to)) {
    destination = new URL(rule.to)
  } else {
    // Keep the visitor's locale prefix (/bg/old → /bg/new), unless the
    // target already names a locale.
    const locale = LOCALE_PREFIX.exec(pathname)?.[1]
    const target =
      locale && !LOCALE_PREFIX.test(rule.to)
        ? `/${locale}${rule.to === '/' ? '' : rule.to}`
        : rule.to
    destination = new URL(target, request.url)
  }
  if (!destination.search && search) destination.search = search

  return NextResponse.redirect(destination, rule.statusCode === '302' ? 302 : 301)
}

// Published slugs from GET /api/known-slugs, for answering unknown URLs with
// a real 404 (see lib/seo/known-routes). Kept in memory per instance like the
// redirects, but a slug that isn't in the list triggers a refetch first (at
// most every KNOWN_SLUGS_RECHECK_MS), so a page published a moment ago is
// never 404'd. If the list can't be loaded, URLs pass through to the page,
// which still shows its (soft) 404.
const KNOWN_SLUGS_TTL_MS = 5 * 60_000
const KNOWN_SLUGS_RECHECK_MS = 5_000
type SlugSets = Record<SlugSection, Set<string>>
type Known = { sets: SlugSets; pages: Record<string, number> }
let knownSlugs: (Known & { fetchedAt: number }) | null = null
let knownSlugsRequest: Promise<Known | null> | null = null

function fetchKnownSlugs(request: NextRequest) {
  knownSlugsRequest ??= fetch(new URL('/api/known-slugs', request.url), {
    cache: 'no-store',
    signal: AbortSignal.timeout(3000),
  })
    .then(async (response) => {
      if (!response.ok) throw new Error(`known-slugs: ${response.status}`)
      const { slugs, pages } = (await response.json()) as KnownRoutes
      const sets = Object.fromEntries(
        SLUG_SECTIONS.map((section) => [section, new Set(slugs[section] ?? [])]),
      ) as SlugSets
      knownSlugs = { sets, pages: pages ?? {}, fetchedAt: Date.now() }
      return knownSlugs
    })
    .catch(() => {
      // Keep the last list (if any); retry after KNOWN_SLUGS_RECHECK_MS.
      if (knownSlugs) knownSlugs.fetchedAt = Date.now()
      return knownSlugs
    })
    .finally(() => {
      knownSlugsRequest = null
    })
  return knownSlugsRequest
}

// true/false, or null when there is no list to answer from.
async function isKnownSlug(
  request: NextRequest,
  event: NextFetchEvent,
  section: SlugSection,
  slug: string,
) {
  let sets = knownSlugs?.sets ?? (await fetchKnownSlugs(request))?.sets
  if (!sets) return null
  if (sets[section].has(slug)) {
    if (knownSlugs && Date.now() - knownSlugs.fetchedAt >= KNOWN_SLUGS_TTL_MS) {
      // Refresh in the background so unpublished pages drop out.
      event.waitUntil(fetchKnownSlugs(request))
    }
    return true
  }
  if (knownSlugs && Date.now() - knownSlugs.fetchedAt >= KNOWN_SLUGS_RECHECK_MS) {
    sets = (await fetchKnownSlugs(request))?.sets
    if (!sets) return null
  }
  return sets[section].has(slug)
}

// Is ?page= in range for the listing at `key` ("<locale>/<internal path>")?
// Uses the list as it is (no refetch): a listing that just gained a page
// shows it within KNOWN_SLUGS_TTL_MS. Without a list, everything passes.
async function isPageInRange(request: NextRequest, key: string) {
  const values = request.nextUrl.searchParams.getAll('page')
  if (values.length === 0) return true
  const pages = knownSlugs?.pages ?? (await fetchKnownSlugs(request))?.pages
  return isValidPage(values, pages?.[key])
}

// Does the (internal, post-i18n) path match a page? See lib/seo/known-routes.
async function routeExists(
  request: NextRequest,
  event: NextFetchEvent,
  segments: string[],
) {
  const check = checkRoute(segments)
  if (check.kind !== 'slug') return check.kind === 'ok'
  return (await isKnownSlug(request, event, check.section, check.slug)) !== false
}

// The matcher below skips dotted paths, so without this `/.well-known/x` would
// reach `[locale]` with ".well-known" as the locale and fail in CMS queries.
// No page lives under a dotted first segment. Single segments like `/foo.txt`
// aren't handled here (robots.txt, sitemap.xml etc. look the same); the (site)
// layout and home page guard against those. A future src/app/.well-known route
// must be excepted here and in the matcher.
function isNonPagePath(pathname: string) {
  const [, first = '', ...rest] = pathname.split('/')
  return first.startsWith('.') || (first.includes('.') && rest.length > 0)
}

function loginRedirect(request: NextRequest, locale: string, target: string) {
  const loginPathname =
    locale === routing.defaultLocale ? '/login' : `/${locale}/login`
  const loginUrl = new URL(loginPathname, request.url)
  loginUrl.searchParams.set('redirect', target)
  return NextResponse.redirect(loginUrl)
}

export default async function proxy(request: NextRequest, event: NextFetchEvent) {
  const { pathname, search } = request.nextUrl

  const dashboard = DASHBOARD_PATH.exec(pathname)
  if (dashboard) {
    const [, prefix, rest] = dashboard
    if (prefix && (routing.locales as readonly string[]).includes(prefix)) {
      return NextResponse.redirect(
        new URL(`/dashboard${rest}${search}`, request.url),
        308,
      )
    }
    if (!prefix) {
      if (!request.cookies.has(SESSION_COOKIE_NAME)) {
        return loginRedirect(request, routing.defaultLocale, pathname + search)
      }
      return NextResponse.rewrite(
        new URL(`/${routing.defaultLocale}${pathname}${search}`, request.url),
      )
    }
  }

  const redirect = await seoRedirect(request, event)
  if (redirect) return redirect

  if (isNonPagePath(pathname)) return new NextResponse(null, { status: 404 })

  const response = handleI18nRouting(request)

  if (response.ok) {
    const rewritten = new URL(
      response.headers.get('x-middleware-rewrite') || request.url,
    )
    const [, locale, ...rest] = rewritten.pathname.split('/')

    if (
      PROTECTED_SECTIONS.includes(rest[0]) &&
      !request.cookies.has(SESSION_COOKIE_NAME)
    ) {
      return loginRedirect(request, locale, pathname + search)
    }

    if (rest[0] === 'docs' && LOCALIZED_DOCS_SECTIONS.includes(rest[1])) {
      const localizedPathname = ['', locale, 'docs', locale, ...rest.slice(1)].join(
        '/',
      )
      return NextResponse.rewrite(new URL(localizedPathname, request.url), {
        headers: response.headers,
      })
    }

    // Unknown URLs (and listing pages past the last) get the site's 404 page
    // with a real 404 status, rather than [...rest] / a [slug] page's or a
    // listing's notFound() under a 200.
    if (
      !(await routeExists(request, event, rest)) ||
      !(await isPageInRange(request, [locale, ...rest].filter(Boolean).join('/')))
    ) {
      return NextResponse.rewrite(new URL(`/${locale}/page-not-found`, request.url), {
        headers: response.headers,
      })
    }

    // ?page=N (N >= 2) of a listing is served by its internal paged route, so
    // the page reads the number from a param and can be prerendered (see
    // src/lib/pagination.ts). The public URL keeps ?page=.
    const page = request.nextUrl.searchParams.get('page')
    if (page && /^[1-9]\d*$/.test(page) && page !== '1') {
      const target = pagedPath(rest, Number(page))
      if (target) {
        const url = new URL(`/${locale}/${target}`, request.url)
        request.nextUrl.searchParams.forEach((value, key) => {
          if (key !== 'page') url.searchParams.append(key, value)
        })
        return NextResponse.rewrite(url, { headers: response.headers })
      }
    }
  }

  return response
}

export const config = {
  matcher: [
    // Match all pathnames except for
    // - … if they start with `/api`, `/admin`, `/tools`, `/_next` or `/_vercel`
    // - … the eve agent's routes (`/eve/…`, `/_eve_internal`, see agent/)
    // - … `/apple-icon` (src/app/apple-icon.tsx, served without an extension)
    // - … the ones containing a dot (e.g. `favicon.ico`)
    '/((?!api|admin|tools|eve/|_eve_internal|_next|_vercel|apple-icon|.*\\..*).*)',

    // However, always match the `robots.txt` doc page (a page slug, not a
    // static file) — it would otherwise be excluded by the dot above.
    '/:locale(bg|en)?/docs/technical-seo/robots.txt',

    // And legacy page URLs from older sites (/about.html, /index.php), so
    // CMS redirects can catch them; without a rule they get the site 404.
    '/((?!api|admin|tools|eve/|_eve_internal|_next|_vercel).*\\.(?:html?|php|aspx?))',

    // And paths that can't be a page (see isNonPagePath): dotfiles such as
    // `/.env`, and dotted first segments such as `/.well-known/x`.
    '/(\\.[^/]*)',
    '/((?!api|admin|tools|eve/|_eve_internal|_next|_vercel)[^/]*\\.[^/]*/.*)',
  ],
}

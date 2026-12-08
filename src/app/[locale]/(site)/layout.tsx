import { cacheLife } from 'next/cache'
import { notFound } from 'next/navigation'
import { hasLocale } from 'next-intl'
import { setRequestLocale } from 'next-intl/server'
import { getPayload } from 'payload'
import config from '@payload-config'

import { routing } from '@/i18n/routing'
import { cmsCache } from '@/lib/cms/cache'
import { Analytics } from '@/components/analytics/analytics'
import { BackgroundPattern27 } from '@/components/background-pattern27'
import { Footer3 } from '@/components/footer3'
import { Navbar3 } from '@/components/navbar3'
import type { Media } from '../../../../payload-types'
import { menuLinks, translated } from '@/utilities/findByLocalizedSlug'

// The navbar's "latest posts" preview. Cached across requests.
async function getNavbarBlogPosts(locale: string) {
  'use cache'
  cmsCache('blog', 'media')
  const payload = await getPayload({ config })

  const { docs: latestPosts } = await payload.find({
    collection: 'blog',
    locale: locale as 'en' | 'bg',
    depth: 1,
    limit: 2,
    sort: '-publishedAt',
    select: { title: true, slug: true, featuredImage: true },
    where: {
      _status: { equals: 'published' },
      ...translated,
    },
  })

  return latestPosts.map((post) => {
    const image =
      post.featuredImage && typeof post.featuredImage === 'object'
        ? (post.featuredImage as Media)
        : null

    return {
      title: post.title,
      href: `/blog/${post.slug ?? post.id}`,
      image: image?.url ?? '',
      alt: image?.alt ?? post.title,
    }
  })
}

// The footer's copyright year. Prerendered pages can't read the clock, so
// it's cached. A page is rebuilt as often as its shortest-lived cache, and
// this layout is on every public page: 'weeks' matches cmsCache, where
// 'days' rebuilt the whole site daily (Vercel ISR writes). The year can lag
// by up to a week in January.
async function getCurrentYear() {
  'use cache'
  cacheLife('weeks')
  return new Date().getFullYear()
}

export default async function FrontendLayout({
  children,
  params,
}: {
  children: React.ReactNode
  params: Promise<{ locale: string }>
}) {
  const { locale } = await params
  // The root layout's check doesn't stop this one rendering, and an unknown
  // locale (e.g. /foo.txt) makes the CMS queries below throw.
  if (!hasLocale(routing.locales, locale)) notFound()

  setRequestLocale(locale)

  const [navbarBlogPosts, { menuDocs, localizedHrefs }, year] = await Promise.all([
    getNavbarBlogPosts(locale),
    menuLinks(locale),
    getCurrentYear(),
  ])

  return (
    <div className="relative isolate w-full min-w-0 overflow-x-clip">
      <BackgroundPattern27 />
      <Navbar3
        blogPosts={navbarBlogPosts}
        menuDocs={menuDocs}
        localizedHrefs={localizedHrefs}
      />
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <main>{children}</main>
        <Footer3 menuDocs={menuDocs} year={year} />
      </div>
      <Analytics />
    </div>
  )
}

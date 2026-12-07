'use client'

import { useEffect } from 'react'
import { useTranslations } from 'next-intl'

// A client component so Link takes the locale from the provider; the
// server Link would read it from the request, which not-found can't.
import { Link } from '@/i18n/navigation'
import { buttonVariants } from '@/components/ui/button'
import { track } from '@/lib/analytics/datalayer'
import { cn } from '@/lib/utils'

// Rendered inside the site layout (navbar + footer) for notFound() calls and,
// via [...rest], for unknown URLs. With Cache Components the response has
// already started, so the status stays 200 and Next adds a noindex tag.
export default function NotFound() {
  const t = useTranslations('NotFound')

  // Report the dead URL and where the visitor came from, to find broken links.
  useEffect(() => {
    track({
      event: 'page_not_found',
      page_path: window.location.pathname,
      page_referrer: document.referrer,
    })
  }, [])

  return (
    <div className="flex flex-col items-center py-24 text-center md:py-32">
      <p className="text-sm font-semibold text-muted-foreground">404</p>
      <h1 className="mt-3 text-3xl font-semibold tracking-tight sm:text-4xl md:text-5xl">
        {t('heading')}
      </h1>
      <p className="mt-4 max-w-xl text-muted-foreground md:text-lg">
        {t('description')}
      </p>
      <div className="mt-10 flex flex-wrap justify-center gap-3">
        <Link href="/" className={buttonVariants({ size: 'lg' })}>
          {t('home')}
        </Link>
        <Link
          href="/services"
          className={buttonVariants({ size: 'lg', variant: 'outline' })}
        >
          {t('services')}
        </Link>
        <Link
          href="/blog"
          className={buttonVariants({ size: 'lg', variant: 'outline' })}
        >
          {t('blog')}
        </Link>
      </div>
    </div>
  )
}

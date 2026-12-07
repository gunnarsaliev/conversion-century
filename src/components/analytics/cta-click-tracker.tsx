'use client'

import { useEffect } from 'react'

import { pageType, track } from '@/lib/analytics/datalayer'

// Contact link → method, by the start of its href.
const CONTACT_METHODS: [prefix: string, method: 'phone' | 'email' | 'whatsapp' | 'viber'][] = [
  ['tel:', 'phone'],
  ['mailto:', 'email'],
  ['https://wa.me/', 'whatsapp'],
  ['https://api.whatsapp.com/', 'whatsapp'],
  ['viber:', 'viber'],
]

function contactMethod(href: string) {
  const lower = href.toLowerCase()
  return CONTACT_METHODS.find(([prefix]) => lower.startsWith(prefix))?.[1]
}

// Reports, with one listener on the document (so links can stay in server
// components):
// - clicks on anything marked `data-cta="id" data-cta-location="where"`;
// - clicks on contact links (tel:, mailto:, WhatsApp, Viber) anywhere on the
//   site, except share links, which are marked `data-share`.
// Capture phase, so a handler that stops propagation can't hide a click.
export function CtaClickTracker() {
  useEffect(() => {
    const onClick = (event: MouseEvent) => {
      if (!(event.target instanceof Element)) return

      const link = event.target.closest<HTMLAnchorElement>('a[href]')
      const href = link?.getAttribute('href')
      const method = href && !link!.closest('[data-share]') ? contactMethod(href) : undefined
      if (method) {
        track({
          event: 'contact_click',
          method,
          page_type: pageType(window.location.pathname),
        })
      }

      const cta = event.target.closest<HTMLElement>('[data-cta]')
      if (!cta?.dataset.cta) return

      track({
        event: 'select_content',
        content_type: 'cta',
        item_id: cta.dataset.cta,
        cta_location: cta.dataset.ctaLocation ?? 'unknown',
        // Without the query string or hash, which could carry personal data.
        link_url: cta.getAttribute('href')?.split(/[?#]/)[0],
      })
    }

    document.addEventListener('click', onClick, { capture: true })
    return () => document.removeEventListener('click', onClick, { capture: true })
  }, [])

  return null
}

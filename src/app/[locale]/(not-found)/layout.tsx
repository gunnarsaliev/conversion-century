import type { Metadata } from 'next'

// The site chrome (navbar, footer) for page-not-found, without (site)'s
// loading.tsx: that Suspense boundary would make notFound() stream under a
// 200 status, even when prerendered.
export { default } from '../(site)/layout'

// Overrides [locale]/layout's `index, follow`, which would otherwise sit next
// to the `noindex` Next adds for notFound() (two conflicting robots tags).
export const metadata: Metadata = { robots: { index: false, follow: true } }

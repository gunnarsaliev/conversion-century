import withMarkdoc from '@markdoc/next.js'
import { withPayload } from '@payloadcms/next/withPayload'
import createNextIntlPlugin from 'next-intl/plugin'
import { withEve } from 'eve/next'

import withSearch from './src/markdoc/search.mjs'

const withNextIntl = createNextIntlPlugin('./src/i18n/request.ts')

/** @type {import('next').NextConfig} */
const nextConfig = {
  // Partial prerendering: static shell + 'use cache' data, dynamic parts
  // stream in <Suspense>. See src/lib/cms for the cached Payload reads.
  cacheComponents: true,
  // Crawlers that get metadata (title, canonical, robots) in <head> instead of
  // streamed into <body>. Pages whose metadata reads the request (?page= on
  // /blog, /events-and-media, author pages) can't put it in the prerendered
  // shell, so everyone else gets it streamed. Next's default list
  // (next/dist/shared/lib/router/utils/html-bots.js, copied here because
  // setting this option replaces it) leaves out Googlebot, which renders JS,
  // and SEO audit crawlers, which then flag the canonical as outside <head>.
  // These bots skip the static shell and render the page per request.
  htmlLimitedBots:
    /[\w-]+-Google|Google-[\w-]+|Chrome-Lighthouse|Slurp|DuckDuckBot|baiduspider|yandex|sogou|bitlybot|tumblr|vkShare|quora link preview|redditbot|ia_archiver|Bingbot|BingPreview|applebot|facebookexternalhit|facebookcatalog|Twitterbot|LinkedInBot|Slackbot|Discordbot|WhatsApp|SkypeUriPreview|Yeti|googleweblight|Googlebot|Screaming Frog|Sitebulb|AhrefsBot|AhrefsSiteAudit|SemrushBot|SiteAuditBot|rogerbot|DeepCrawl|Lumar|Labrika|OAI-SearchBot|ChatGPT-User|GPTBot|PerplexityBot|ClaudeBot|Claude-User|Claude-SearchBot|validator\.w3\.org|W3C_Validator|Validator\.nu/i,
  pageExtensions: ['js', 'jsx', 'md', 'ts', 'tsx'],
  // Loaded from node_modules at runtime instead of being bundled; renders the
  // offer PDF in special-offer/pdf.
  serverExternalPackages: ['@react-pdf/renderer'],
  // The offer PDF reads its font and images from disk by path, which the
  // file tracer can't see; ship them with that route.
  outputFileTracingIncludes: {
    // Fonts for the generated social cards (src/app/og-card.png).
    '/og-card.png': ['./assets/fonts/*.ttf'],
    '/*/{special-offer,offers/*}/pdf': [
      './node_modules/@expo-google-fonts/inter/{400Regular,600SemiBold,700Bold}/*.ttf',
      './src/app/**/offer/*.png',
    ],
  },
  // Security headers on every response. No full CSP yet: GTM/Cookiebot load
  // third-party scripts, so a script-src policy needs testing against them.
  async headers() {
    return [
      {
        source: '/:path*',
        headers: [
          { key: 'Strict-Transport-Security', value: 'max-age=63072000; includeSubDomains' },
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
          { key: 'Content-Security-Policy', value: "frame-ancestors 'self'" },
          { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=()' },
        ],
      },
    ]
  },
  // The public site used to live under /website (behind the pre-launch login
  // gate); old links, including ones saved in Payload rich text, still work.
  async redirects() {
    return [
      { source: '/website', destination: '/', permanent: true },
      // The standalone team page was folded into About.
      { source: '/team', destination: '/about', permanent: true },
      { source: '/:locale(en|bg)/team', destination: '/:locale/about', permanent: true },
      { source: '/website/:path*', destination: '/:path*', permanent: true },
      // Blog categories used to be `?category=`; they now live at
      // /blog/<category> (unknown categories 404 there).
      {
        source: '/blog',
        has: [{ type: 'query', key: 'category', value: '(?<category>[a-z0-9-]+)' }],
        destination: '/blog/:category',
        permanent: true,
      },
      {
        source: '/:locale(en|bg)/blog',
        has: [{ type: 'query', key: 'category', value: '(?<category>[a-z0-9-]+)' }],
        destination: '/:locale/blog/:category',
        permanent: true,
      },
      { source: '/:locale(en|bg)/website', destination: '/:locale', permanent: true },
      {
        source: '/:locale(en|bg)/website/:path*',
        destination: '/:locale/:path*',
        permanent: true,
      },
    ]
  },
  experimental: {
    // src/app/global-not-found.tsx: 404 page for URLs outside [locale]
    // (e.g. /old-page.php, which the locale proxy doesn't match).
    globalNotFound: true,
    serverActions: {
      // The testimonial form uploads up to two images (2 MB each) via a
      // Server Action; the 1 MB default is too small. Stays under Vercel's
      // 4.5 MB request body limit.
      bodySizeLimit: '4.5mb',
    },
  },
  images: {
    // One format and fewer widths: each (image, width, format) combination is
    // a separate Vercel image transformation.
    formats: ['image/webp'],
    deviceSizes: [640, 1080, 1920],
    // CMS uploads never change in place (a new upload gets a new filename),
    // so an optimized image can be cached for a year.
    minimumCacheTTL: 31536000,
    remotePatterns: [
      {
        protocol: 'https',
        hostname: 'pub-05efc1b2acd64b71beacdf66eed34654.r2.dev',
      },
      {
        protocol: 'https',
        hostname: 'media.cc-hub.online',
      },
      {
        protocol: 'https',
        hostname: 'pub-76ccbd1b05d242bb95e33c78f3b52f32.r2.dev',
      },
      {
        protocol: 'https',
        hostname: 'images.unsplash.com',
      },
      // YouTube thumbnails for src/components/ui/video-embed.tsx.
      {
        protocol: 'https',
        hostname: 'i.ytimg.com',
        pathname: '/vi/**',
      },
    ],
  },
}

// withEve mounts the dashboard AI search agent (agent/) at /eve/v1/*: `next
// dev` starts it, and on Vercel it deploys as its own service.
export default withEve(
  withPayload(
    withNextIntl(
      withSearch(
        withMarkdoc({ schemaPath: './src/markdoc', nextjsExports: [] })(
          nextConfig,
        ),
      ),
    ),
  ),
)

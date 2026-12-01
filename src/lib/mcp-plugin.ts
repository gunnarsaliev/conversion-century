import { mcpPlugin } from '@payloadcms/plugin-mcp'
import type { CollectionSlug } from 'payload'

import { adminOnly, isAdmin } from './roles'

// ---------------------------------------------------------------------------
// Payload MCP server (POST /api/mcp)
// ---------------------------------------------------------------------------
//
// Two kinds of client, told apart by their API key (/admin → MCP → API Keys),
// where each operation must also be ticked per collection:
// - The dashboard AI search (eve agent in agent/, env PAYLOAD_MCP_API_KEY,
//   owned by a dedicated editor-role user): `find` only.
// - Content editing from Claude Code: `find` and `update` on the website
//   content collections (WEBSITE_CONTENT below), e.g. to apply proofreading
//   to one locale. Updates run the collections' hooks, so cached pages
//   refresh.
// No collection registers create or delete tools. Queries run with
// overrideAccess: false, so the key user's own access rules still apply.
//
// Not exposed: documents, notifications, job-applicants (applicant PII) and
// the import/export collections. Media is exposed only for its alt text.

const collections: Record<string, string> = {
  // Clients pipeline
  clients:
    'Clients, leads and consultations (one collection; `status` says which: consultation → lead → active client …).',
  contacts: 'People at client companies (name, email, phone, role), linked from clients.',
  'work-checklist': 'Checklist item templates for client work.',
  'client-checklist-progress': "Each client's progress on checklist items.",
  // Offers & services
  offers: 'Commercial offers sent to clients/leads (status: draft, sent, accepted, declined).',
  services: 'Services and prices (the pricelist).',
  // Team
  users: 'Team members: names, job titles, roles, status, birthdays and work anniversaries.',
  // Website content
  'home-page': 'Copy and images of the home page (one document, a tab per section).',
  'about-page': 'Copy and images of the About page (one document, a tab per section).',
  blog: 'Blog posts on the public website.',
  'case-studies': 'Case studies on the public website.',
  solutions: 'Solution pages on the public website.',
  industries: 'Industry pages on the public website.',
  testimonials: 'Client testimonials.',
  events: 'Events and media appearances.',
  'job-listings': 'Open job positions.',
  'page-meta': 'SEO meta titles/descriptions per page.',
  redirects: 'SEO URL redirects.',
  faqs: 'FAQ categories and their questions on the public website.',
  media: 'Uploaded images: alt text and caption (localized).',
}

// Collections whose public copy can be edited over MCP (find + update).
const WEBSITE_CONTENT = new Set([
  'home-page',
  'about-page',
  'blog',
  'case-studies',
  'solutions',
  'industries',
  'services',
  'events',
  'job-listings',
  'faqs',
  'page-meta',
  'redirects',
  'media',
])

export const payloadMcpPlugin = mcpPlugin({
  collections: Object.fromEntries(
    Object.entries(collections).map(([slug, description]) => [
      slug as CollectionSlug,
      { description, enabled: { find: true, update: WEBSITE_CONTENT.has(slug) } },
    ]),
  ),
  mcp: {
    serverOptions: {
      serverInfo: { name: 'conversion-century-cms', version: '1.0.0' },
    },
  },
  // The eve agent sends its key in `X-Payload-MCP-Key`: eve manages the
  // `Authorization` header of MCP connections itself, which mangled the
  // Bearer key. Other clients (curl, Claude Code) can still use
  // `Authorization: Bearer <key>`.
  overrideAuth: (req, getDefaultMcpAccessSettings) =>
    getDefaultMcpAccessSettings(req.headers.get('x-payload-mcp-key') ?? undefined),
  // Only admins manage API keys (the plugin's default lets any signed-in
  // user create keys for themselves).
  overrideApiKeyCollection: (collection) => ({
    ...collection,
    admin: { ...collection.admin, hidden: ({ user }) => !isAdmin(user) },
    access: {
      ...collection.access,
      create: adminOnly,
      read: adminOnly,
      update: adminOnly,
      delete: adminOnly,
      unlock: adminOnly,
    },
  }),
})

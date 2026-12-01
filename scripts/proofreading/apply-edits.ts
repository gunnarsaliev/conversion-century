// Applies the proofreader's edits (edits.json, built by parse-csv.ts) to the
// Bulgarian locale of the CMS. Each edit replaces a snippet of text inside
// the document its page comes from: plain fields, SEO meta, Lexical rich text
// and the alt text of the document's images.
//
// Run with: pnpm proofreading:apply                 (dry run, writes report.json)
//           pnpm proofreading:apply --apply         (saves the changes)
//           pnpm proofreading:apply --section=services,solutions
//           pnpm proofreading:apply --ids=1-3,1-4
//
// An edit is applied only when its snippet is found exactly once in the
// target (or more than once when the report lists several places, e.g.
// "Метаописание / Текст", which means "replace every occurrence"). Anything
// else is reported for a manual fix:
//   not_found     the snippet isn't in the Bulgarian text
//   ambiguous     found in several places or documents
//   needs_manual  the snippet spans formatting (bold, links) in rich text
//   done_in_code  the text is in messages/bg.json and was already fixed there
//   skipped       the page is a hardcoded legal page or an author (Phase 3)
import { readFileSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { getPayload, type CollectionSlug, type Payload } from 'payload'

import config from '../../payload.config'
import type { Edit } from './parse-csv'

const DIR = path.resolve(process.cwd(), 'scripts/proofreading')
const args = process.argv.slice(2)
const APPLY = args.includes('--apply')
const option = (name: string) =>
  args
    .find((a) => a.startsWith(`--${name}=`))
    ?.split('=')[1]
    ?.split(',')
    .filter(Boolean)
const SECTIONS = option('section')
const IDS = option('ids')
const INCLUDE_USERS = args.includes('--users')

type Status = 'applied' | 'would_apply' | 'not_found' | 'ambiguous' | 'needs_manual' | 'done_in_code' | 'skipped'
interface Result {
  id: string
  url: string
  status: Status
  where?: string[]
  original: string
  replacement: string
  detail?: string
}

// Keys that never hold page copy.
const SKIP_KEYS = new Set([
  'id', 'slug', 'blockType', 'blockName', 'url', 'href', 'link', 'icon', '_status',
  'createdAt', 'updatedAt', 'publishedAt', 'date', 'type', 'format', 'mode', 'direction',
  'filename', 'mimeType', 'thumbnailURL', 'version', 'email', 'categories', 'tag', 'style',
])

// Collections a list page draws its cards from. Their SEO meta is in page-meta.
const LIST_SOURCES: Record<string, CollectionSlug[]> = {
  uslugi: ['services', 'page-meta'],
  resheniya: ['solutions', 'page-meta'],
  industrii: ['industries', 'page-meta'],
  kazusi: ['case-studies', 'page-meta'],
  klienti: ['case-studies', 'home-page', 'page-meta'],
  blog: ['blog', 'page-meta'],
  'sabitiya-i-media': ['events', 'page-meta'],
  faqs: ['faqs', 'page-meta'],
  otzivi: ['page-meta'],
  'svobodni-pozitsii': ['job-listings', 'page-meta'],
  'zapazi-konsultatsiya': ['page-meta'],
}

type Json = Record<string, unknown>
interface Doc {
  collection: CollectionSlug
  id: number | string
  label: string
  data: Json
  dirty: Set<string> // top-level keys changed
}

const isLexical = (v: unknown): v is { root: Json } =>
  !!v && typeof v === 'object' && 'root' in v && typeof (v as Json).root === 'object'

// Every replaceable string in a value, as get/set handles. `top` is the
// document's top-level key it sits under, which is what gets saved.
interface Slot {
  top: string
  path: string
  get: () => string
  set: (s: string) => void
}
function collectSlots(value: unknown, top: string, pathSoFar: string, out: Slot[]) {
  if (Array.isArray(value)) {
    value.forEach((v, i) => {
      if (typeof v === 'string') {
        out.push({ top, path: `${pathSoFar}[${i}]`, get: () => value[i], set: (s) => (value[i] = s) })
      } else collectSlots(v, top, `${pathSoFar}[${i}]`, out)
    })
    return
  }
  if (!value || typeof value !== 'object') return
  const obj = value as Json
  if (obj.type === 'text' && typeof obj.text === 'string') {
    out.push({ top, path: pathSoFar, get: () => obj.text as string, set: (s) => (obj.text = s) })
    return
  }
  for (const [key, v] of Object.entries(obj)) {
    if (SKIP_KEYS.has(key)) continue
    const p = pathSoFar ? `${pathSoFar}.${key}` : key
    if (typeof v === 'string') out.push({ top, path: p, get: () => obj[key] as string, set: (s) => (obj[key] = s) })
    else collectSlots(v, top, p, out)
  }
}

// Plain text of each Lexical block (paragraph, heading, list item), to spot a
// snippet that spans several text nodes.
function lexicalBlocks(value: unknown, out: string[] = []): string[] {
  if (Array.isArray(value)) value.forEach((v) => lexicalBlocks(v, out))
  else if (value && typeof value === 'object') {
    const obj = value as Json
    if (isLexical(obj)) lexicalBlocks(obj.root, out)
    else if (Array.isArray(obj.children)) {
      const texts = (obj.children as Json[]).filter((c) => c.type === 'text' || c.type === 'link')
      if (texts.length) out.push(blockText(obj))
      ;(obj.children as Json[]).forEach((c) => lexicalBlocks(c, out))
    } else Object.values(obj).forEach((v) => lexicalBlocks(v, out))
  }
  return out
}
const blockText = (node: Json): string =>
  node.type === 'text'
    ? String(node.text ?? '')
    : Array.isArray(node.children)
      ? (node.children as Json[]).map(blockText).join('')
      : ''

const count = (haystack: string, needle: string) => haystack.split(needle).length - 1

async function loadDocs(payload: Payload, collection: CollectionSlug, slug: string | null): Promise<Doc[]> {
  const where = slug && collection !== 'page-meta' ? { slug: { equals: slug } } : undefined
  const { docs } = await payload.find({
    collection,
    where,
    locale: 'bg',
    fallbackLocale: false,
    depth: 0,
    limit: slug ? 1 : 500,
    pagination: false,
    overrideAccess: true,
  })
  return (docs as unknown as Json[]).map((d) => ({
    collection,
    id: d.id as number | string,
    label: `${collection}/${(d.slug as string) ?? d.id}`,
    data: d,
    dirty: new Set(),
  }))
}

// The Media docs a document links to (for image alt text).
function mediaIds(value: unknown, out = new Set<number | string>()): Set<number | string> {
  if (Array.isArray(value)) value.forEach((v) => mediaIds(v, out))
  else if (value && typeof value === 'object') {
    for (const [key, v] of Object.entries(value as Json)) {
      if (/image|photo|logo|thumbnail|cover|avatar|media/i.test(key) && (typeof v === 'number' || typeof v === 'string'))
        out.add(v)
      else mediaIds(v, out)
    }
  }
  return out
}

async function main() {
  const payload = await getPayload({ config })
  const all: Edit[] = JSON.parse(readFileSync(path.join(DIR, 'edits.json'), 'utf8'))
  const bgJson = readFileSync(path.resolve(process.cwd(), 'messages/bg.json'), 'utf8')

  const edits = all.filter((e) => {
    if (IDS && !IDS.includes(e.id)) return false
    if (!SECTIONS) return true
    const key = e.target.kind === 'doc' ? e.target.collection : e.target.kind === 'list' ? e.target.page.split('/')[0] : 'legal'
    return SECTIONS.includes(key)
  })

  const cache = new Map<string, Doc[]>()
  const docsFor = async (collection: CollectionSlug, slug: string | null) => {
    const key = `${collection}:${slug ?? '*'}`
    if (!cache.has(key)) cache.set(key, await loadDocs(payload, collection, slug))
    return cache.get(key)!
  }
  const mediaCache = new Map<string, Doc>()
  const mediaFor = async (docs: Doc[]) => {
    const ids = [...new Set(docs.flatMap((d) => [...mediaIds(d.data)]))]
    const out: Doc[] = []
    for (const id of ids) {
      const key = String(id)
      if (!mediaCache.has(key)) {
        const m = await payload
          .findByID({ collection: 'media', id, locale: 'bg', fallbackLocale: false, depth: 0, overrideAccess: true })
          .catch(() => null)
        if (!m) continue
        mediaCache.set(key, { collection: 'media', id, label: `media/${id}`, data: { alt: (m as unknown as Json).alt ?? '' }, dirty: new Set() })
      }
      out.push(mediaCache.get(key)!)
    }
    return out
  }

  const results: Result[] = []
  for (const e of edits) {
    const base = { id: e.id, url: e.url, original: e.original, replacement: e.replacement }
    const t = e.target

    // Percentages ("69.40%" → "69,4%") are formatted by src/lib/format-percent.ts.
    if (/^\d+\.\d+%$/.test(e.original)) {
      results.push({ ...base, status: 'done_in_code', detail: 'src/lib/format-percent.ts' })
      continue
    }
    if (t.kind === 'legal' || (t.kind === 'doc' && t.collection === 'users' && !INCLUDE_USERS)) {
      results.push({ ...base, status: bgJson.includes(e.replacement) ? 'done_in_code' : 'skipped' })
      continue
    }

    let docs: Doc[]
    if (t.kind === 'doc') docs = await docsFor(t.collection as CollectionSlug, t.slug)
    else {
      const sources = LIST_SOURCES[t.page.split('/')[0]] ?? ['page-meta']
      docs = (await Promise.all(sources.map((c) => docsFor(c, null)))).flat()
    }
    if (t.kind === 'doc' && docs.length === 0) {
      // e.g. /bg/blog/<category> pages, whose text is in messages/bg.json
      const inCode = bgJson.includes(e.replacement) && !bgJson.includes(e.original)
      results.push(
        inCode
          ? { ...base, status: 'done_in_code' }
          : { ...base, status: 'not_found', detail: `no ${t.collection} with bg slug "${t.slug}"` },
      )
      continue
    }
    if (/Описание на изображение/.test(e.location)) docs = [...docs, ...(await mediaFor(docs))]

    const slotsByDoc = docs.map((d) => {
      const slots: Slot[] = []
      for (const [key, v] of Object.entries(d.data)) {
        if (SKIP_KEYS.has(key)) continue
        if (typeof v === 'string') slots.push({ top: key, path: key, get: () => d.data[key] as string, set: (s) => (d.data[key] = s) })
        else collectSlots(v, key, key, slots)
      }
      return { doc: d, slots: slots.filter((s) => s.get().includes(e.original)) }
    })
    const hits = slotsByDoc.filter((x) => x.slots.length)
    const occurrences = hits.reduce((n, x) => n + x.slots.reduce((m, s) => m + count(s.get(), e.original), 0), 0)
    const where = hits.flatMap((x) => x.slots.map((s) => `${x.doc.label} ${s.path}`))

    if (occurrences === 0) {
      if (bgJson.includes(e.replacement) && !bgJson.includes(e.original)) {
        results.push({ ...base, status: 'done_in_code' })
        continue
      }
      const spans = docs.filter((d) => lexicalBlocks(d.data).some((b) => b.includes(e.original)))
      results.push(
        spans.length
          ? { ...base, status: 'needs_manual', where: spans.map((d) => d.label), detail: 'snippet spans formatting in rich text' }
          : { ...base, status: 'not_found' },
      )
      continue
    }

    const multiPlace = e.location.includes('/')
    if (hits.length > 1 || (occurrences > 1 && !multiPlace)) {
      results.push({ ...base, status: 'ambiguous', where })
      continue
    }

    for (const { doc, slots } of hits) {
      for (const s of slots) {
        s.set(s.get().split(e.original).join(e.replacement))
        doc.dirty.add(s.top)
      }
    }
    results.push({ ...base, status: APPLY ? 'applied' : 'would_apply', where })
  }

  if (APPLY) {
    const dirty = [...new Set([...cache.values()].flat()), ...mediaCache.values()].filter((d) => d.dirty.size)
    for (const d of dirty) {
      const data = Object.fromEntries([...d.dirty].map((k) => [k, d.data[k]]))
      await payload.update({ collection: d.collection, id: d.id, locale: 'bg', depth: 0, data: data as never, overrideAccess: true })
      console.log(`saved ${d.label} (${[...d.dirty].join(', ')})`)
    }
  }

  const tally = results.reduce<Record<string, number>>((acc, r) => ((acc[r.status] = (acc[r.status] ?? 0) + 1), acc), {})
  writeFileSync(path.join(DIR, 'report.json'), JSON.stringify(results, null, 2) + '\n')
  console.log(`\n${results.length} edits (${APPLY ? 'applied' : 'dry run'}):`, tally)
  for (const r of results.filter((r) => !['applied', 'would_apply', 'done_in_code'].includes(r.status)))
    console.log(`  ${r.status.padEnd(12)} ${r.id.padEnd(7)} «${r.original.slice(0, 60)}»${r.where ? `  → ${r.where.slice(0, 3).join('; ')}` : ''}`)
  console.log('\nFull report: scripts/proofreading/report.json')
}

// `payload run` calls process.exit() as soon as this module finishes loading,
// so main must be awaited at the top level.
await main()

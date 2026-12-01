// Turns the proofreader's CSVs (source/*.csv, 30.11.2026) into edits.json:
// one entry per suggested edit, with the collection and slug it belongs to.
// Also lists the edits whose original text is in messages/bg.json or in the
// hardcoded Bulgarian legal pages, which are fixed in code, not the CMS.
//
// Run with: node scripts/proofreading/parse-csv.ts
import { readFileSync, readdirSync, writeFileSync } from 'node:fs'
import path from 'node:path'

const DIR = path.dirname(new URL(import.meta.url).pathname)
const ROOT = path.resolve(DIR, '../..')

export type Target =
  | { kind: 'doc'; collection: string; slug: string | null }
  | { kind: 'list'; page: string; query: string }
  | { kind: 'legal'; slug: string }

export interface Edit {
  id: string // "<page №>-<row index within page>"
  page: number
  url: string
  section: string
  title: string
  location: string
  type: string
  original: string
  replacement: string
  note: string
  target: Target
}

function parseCsv(text: string): string[][] {
  const rows: string[][] = []
  let row: string[] = []
  let field = ''
  let quoted = false
  for (let i = 0; i < text.length; i++) {
    const c = text[i]
    if (quoted) {
      if (c === '"' && text[i + 1] === '"') {
        field += '"'
        i++
      } else if (c === '"') quoted = false
      else field += c
    } else if (c === '"') quoted = true
    else if (c === ',') {
      row.push(field)
      field = ''
    } else if (c === '\n' || c === '\r') {
      if (c === '\r' && text[i + 1] === '\n') i++
      row.push(field)
      rows.push(row)
      row = []
      field = ''
    } else field += c
  }
  if (field || row.length) rows.push([...row, field])
  return rows
}

const read = (name: string) =>
  parseCsv(readFileSync(path.join(DIR, 'source', name), 'utf8')).slice(4)

// Public BG path → where its text lives.
const DETAIL: Record<string, string> = {
  uslugi: 'services',
  resheniya: 'solutions',
  industrii: 'industries',
  kazusi: 'case-studies',
  blog: 'blog',
  'sabitiya-i-media': 'events',
  faqs: 'faqs',
  kariera: 'job-listings',
  avtori: 'users',
}

function targetFor(url: string): Target {
  const u = new URL(url)
  const parts = u.pathname.replace(/^\/bg\/?/, '').split('/').filter(Boolean)
  if (parts.length === 0) return { kind: 'doc', collection: 'home-page', slug: null }
  if (parts[0] === 'za-nas') return { kind: 'doc', collection: 'about-page', slug: null }
  if (parts[0] === 'legal') return { kind: 'legal', slug: parts[1] }
  if (parts.length === 2 && DETAIL[parts[0]])
    return { kind: 'doc', collection: DETAIL[parts[0]], slug: decodeURIComponent(parts[1]) }
  return { kind: 'list', page: parts.join('/'), query: u.search }
}

const scope = new Map<string, { section: string; title: string; url: string }>()
for (const r of read('scope.csv')) {
  if (!/^\d+$/.test(r[0] ?? '')) continue
  // A redirected address files its edits under the final page (column 8).
  scope.set(r[0], { section: r[1], title: r[2], url: r[8] })
}

const counters = new Map<string, number>()
const edits: Edit[] = []
for (const r of read('by-page.csv')) {
  if (!/^\d+$/.test(r[0] ?? '')) continue
  const s = scope.get(r[0])
  if (!s) throw new Error(`Row for page ${r[0]} has no entry in scope.csv`)
  const n = (counters.get(r[0]) ?? 0) + 1
  counters.set(r[0], n)
  edits.push({
    id: `${r[0]}-${n}`,
    page: Number(r[0]),
    url: s.url,
    section: s.section,
    title: r[1],
    location: r[2],
    type: r[3],
    original: r[4].replace(/…$/, ''),
    replacement: r[5],
    note: r[6],
    target: targetFor(s.url),
  })
}

writeFileSync(path.join(DIR, 'edits.json'), JSON.stringify(edits, null, 2) + '\n')

// Which edits are in code rather than the CMS.
const bgJson = readFileSync(path.join(ROOT, 'messages/bg.json'), 'utf8')
const legalDir = path.join(ROOT, 'src/components/legal/bg')
const legal = readdirSync(legalDir).map((f) => ({
  file: `src/components/legal/bg/${f}`,
  text: readFileSync(path.join(legalDir, f), 'utf8'),
}))
const inCode = edits.flatMap((e) => {
  const where = [
    ...(bgJson.includes(e.original) ? ['messages/bg.json'] : []),
    ...legal.filter((l) => l.text.includes(e.original)).map((l) => l.file),
  ]
  return where.length ? [{ id: e.id, url: e.url, original: e.original, where }] : []
})

const byKind = edits.reduce<Record<string, number>>((acc, e) => {
  const k = e.target.kind === 'doc' ? e.target.collection : e.target.kind
  acc[k] = (acc[k] ?? 0) + 1
  return acc
}, {})
console.log(`${edits.length} edits → scripts/proofreading/edits.json`)
console.log('By target:', byKind)
console.log(`\n${inCode.length} edits found in code:`)
for (const c of inCode) console.log(`  ${c.id}  ${c.where.join(', ')}  «${c.original.slice(0, 60)}»`)

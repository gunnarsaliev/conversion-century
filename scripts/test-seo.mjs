#!/usr/bin/env node
// SEO regression checks against the production build (`npm run build` first).
//
//   npm run test:seo
//
// Starts `next start` on a free port, reads the sitemap, fetches every URL in
// it (with Googlebot's user agent, as search engines see them) and checks:
//   1. every sitemap URL answers 200 (no dead /bg/… or renamed pages)
//   2. exactly one <link rel="canonical">, inside <head>
//   3. no <div> inside a <button> (invalid HTML; use <span>)
//   4. every JSON-LD block parses, and every `image`/`logo` in it is an
//      absolute https:// URL
// Exits 1 with a list of failures, 0 when everything passes. Reads only.

import { spawn } from 'node:child_process'
import { createServer } from 'node:net'

const UA = 'Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)'
const CONCURRENCY = 8

const freePort = () =>
  new Promise((resolve, reject) => {
    const server = createServer()
    server.listen(0, () => {
      const { port } = server.address()
      server.close(() => resolve(port))
    })
    server.on('error', reject)
  })

async function startServer(port) {
  const child = spawn('npx', ['next', 'start', '-p', String(port)], {
    stdio: ['ignore', 'pipe', 'pipe'],
    env: process.env,
  })
  let log = ''
  child.stdout.on('data', (d) => (log += d))
  child.stderr.on('data', (d) => (log += d))
  const base = `http://localhost:${port}`
  for (let i = 0; i < 90; i++) {
    if (child.exitCode !== null) throw new Error(`next start exited:\n${log}`)
    try {
      const res = await fetch(`${base}/robots.txt`)
      if (res.ok) return { child, base }
    } catch {}
    await new Promise((r) => setTimeout(r, 1000))
  }
  child.kill()
  throw new Error(`next start did not come up in 90s:\n${log}`)
}

function* jsonLdImages(node, path = '$') {
  if (Array.isArray(node)) {
    for (const [i, item] of node.entries()) yield* jsonLdImages(item, `${path}[${i}]`)
  } else if (node && typeof node === 'object') {
    for (const [key, value] of Object.entries(node)) {
      if (key === 'image' || key === 'logo') {
        const values = Array.isArray(value) ? value : [value]
        for (const v of values) {
          const url = typeof v === 'string' ? v : v?.url ?? v?.contentUrl
          if (url !== undefined) yield { path: `${path}.${key}`, url }
        }
      }
      yield* jsonLdImages(value, `${path}.${key}`)
    }
  }
}

function checkHtml(html) {
  const problems = []
  const headEnd = html.indexOf('</head>')
  const canonicals = [...html.matchAll(/<link[^>]+rel="canonical"[^>]*>/g)]
  if (canonicals.length !== 1) problems.push(`${canonicals.length} canonical tags (want 1)`)
  else if (headEnd === -1 || canonicals[0].index > headEnd) problems.push('canonical outside <head>')

  for (const [button] of html.matchAll(/<button\b[^>]*>[\s\S]*?<\/button>/g)) {
    if (/<div\b/.test(button)) {
      problems.push(`<div> inside <button>: ${button.slice(0, 120)}…`)
      break
    }
  }

  for (const [, json] of html.matchAll(/<script type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/g)) {
    let data
    try {
      data = JSON.parse(json)
    } catch (error) {
      problems.push(`JSON-LD does not parse: ${error.message}`)
      continue
    }
    for (const { path, url } of jsonLdImages(data)) {
      if (typeof url !== 'string' || !url.startsWith('https://')) {
        problems.push(`JSON-LD ${path} is not an absolute https URL: ${JSON.stringify(url)}`)
      }
    }
  }
  return problems
}

async function main() {
  const port = await freePort()
  const { child, base } = await startServer(port)
  const failures = []
  try {
    const sitemap = await (await fetch(`${base}/sitemap.xml`)).text()
    const urls = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map(([, loc]) => {
      const { pathname, search } = new URL(loc)
      return pathname + search
    })
    if (urls.length === 0) failures.push({ url: '/sitemap.xml', problems: ['no URLs'] })

    const queue = [...urls]
    let done = 0
    await Promise.all(
      Array.from({ length: CONCURRENCY }, async () => {
        for (let url = queue.shift(); url; url = queue.shift()) {
          const res = await fetch(base + url, { headers: { 'User-Agent': UA }, redirect: 'manual' })
          const problems =
            res.status === 200 ? checkHtml(await res.text()) : [`status ${res.status} (in sitemap)`]
          if (problems.length) failures.push({ url, problems })
          done++
        }
      }),
    )
    console.log(`Checked ${done} sitemap URLs.`)
  } finally {
    child.kill()
  }

  if (failures.length) {
    console.error(`\n${failures.length} page(s) failed:`)
    for (const { url, problems } of failures.sort((a, b) => a.url.localeCompare(b.url))) {
      console.error(`\n  ${url}`)
      for (const problem of problems) console.error(`    - ${problem}`)
    }
    process.exit(1)
  }
  console.log('All SEO checks passed.')
}

main().catch((error) => {
  console.error(error)
  process.exit(1)
})

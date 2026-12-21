/**
 * The sitemaps: the index (`/sitemap-index.xml`) names the public pages'
 * (`/sitemap-0.xml`, the `sitemapPaths` of src/app.tsx) and the events'
 * (`/sitemap-events.xml`, read at request time).
 */
import { type Context, Hono } from 'hono'

import { escapeHtml } from '@lib/html'
import type { AppEnv } from '@lib/page'
import { listEvents } from '@server/db/queries'

const XML = 'application/xml; charset=utf-8'

const xml = (c: Context<AppEnv>, body: string, headers: Record<string, string> = {}): Response =>
  c.body(`<?xml version="1.0" encoding="UTF-8"?>${body}`, 200, { 'Content-Type': XML, ...headers })

/** A `<urlset>` of absolute URLs, each with its `<lastmod>` where it has one. */
const urlset = (urls: { loc: string; lastmod?: string }[]): string => {
  // An unescaped `&` from a hand-set slug would make the whole document unparseable.
  const entries = urls.map(({ loc, lastmod }) => `<url><loc>${escapeHtml(loc)}</loc>${lastmod === undefined ? '' : `<lastmod>${lastmod}</lastmod>`}</url>`)

  return `<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${entries.join('')}</urlset>`
}

/** W3C-datetime for `<lastmod>`; empty when the stored value is unparseable. */
const lastmod = (value: string): string => {
  const time = Date.parse(value)

  return Number.isNaN(time) ? '' : new Date(time).toISOString()
}

/** The three sitemaps; `paths` are the public pages (no trailing slash but the root's). */
export default (paths: string[]) =>
  new Hono<AppEnv>()
    .get('/sitemap-index.xml', (c) => {
      const sitemaps = ['/sitemap-events.xml', '/sitemap-0.xml'].map((path) => `<sitemap><loc>${new URL(path, c.var.site).href}</loc></sitemap>`)

      return xml(c, `<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${sitemaps.join('')}</sitemapindex>`)
    })
    .get('/sitemap-0.xml', (c) => xml(c, urlset(paths.map((path) => ({ loc: new URL(path, c.var.site).href })))))
    // The event pages, listed at request time.
    .get('/sitemap-events.xml', (c) => {
      let events

      try {
        // Every published event page, past ones included (the sitemap is their only link).
        events = listEvents({ published: true, newestFirst: true, limit: 1000 })
      } catch (err) {
        // eslint-disable-next-line no-console
        console.error('[sitemap] events failed', String(err))

        return c.text('unavailable', 503, { 'Cache-Control': 'no-store' })
      }

      // A urlset with no children is valid, so an empty calendar yields an empty
      // sitemap rather than a 404 the crawler logs as an error.
      const body = urlset(events.map((event) => ({ loc: new URL(`/event/${event.slug}`, c.var.site).href, lastmod: lastmod(event.updated_at) })))

      // The page cache spares the database; crawlers may keep it an hour.
      return xml(c, body, { 'Cache-Control': 'public, max-age=3600, must-revalidate' })
    })

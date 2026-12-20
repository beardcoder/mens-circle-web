/**
 * The sitemaps: the index (`/sitemap-index.xml`) names the public pages'
 * (`/sitemap-0.xml`, the pages `src/app.ts` marks `sitemap: true`) and the events'
 * (`/sitemap-events.xml`, read at request time).
 */
import { escapeHtml } from '@lib/html'
import { listEvents } from '@server/db/queries'

import type { Route } from '../http/route'

const XML = 'application/xml; charset=utf-8'

const xml = (body: string, headers: Record<string, string> = {}): Response =>
  new Response(`<?xml version="1.0" encoding="UTF-8"?>${body}`, { headers: { 'Content-Type': XML, ...headers } })

/** A `<urlset>` of absolute URLs, each with its `<lastmod>` where it has one. */
const urlset = (urls: { loc: string; lastmod?: string }[]): string => {
  // An unescaped `&` from a hand-set slug would make the whole document unparseable.
  const entries = urls.map(({ loc, lastmod }) => `<url><loc>${escapeHtml(loc)}</loc>${lastmod === undefined ? '' : `<lastmod>${lastmod}</lastmod>`}</url>`)

  return `<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${entries.join('')}</urlset>`
}

export const sitemapIndex = {
  GET(ctx) {
    const sitemaps = ['/sitemap-events.xml', '/sitemap-0.xml'].map((path) => `<sitemap><loc>${new URL(path, ctx.site).href}</loc></sitemap>`)

    return xml(`<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${sitemaps.join('')}</sitemapindex>`)
  },
} satisfies Route

/** The public pages at `paths` (no trailing slash but the root's). */
export const pageSitemap = (paths: string[]): Route => ({
  GET: (ctx) => xml(urlset(paths.map((path) => ({ loc: new URL(path, ctx.site).href })))),
})

/** W3C-datetime for `<lastmod>`; empty when the stored value is unparseable. */
const lastmod = (value: string): string => {
  const time = Date.parse(value)

  return Number.isNaN(time) ? '' : new Date(time).toISOString()
}

/** The event pages, listed at request time. */
export const eventSitemap = {
  GET(ctx) {
    let events

    try {
      // Every published event page, past ones included (the sitemap is their only link).
      events = listEvents({ published: true, newestFirst: true, limit: 1000 })
    } catch (err) {
      // eslint-disable-next-line no-console
      console.error('[sitemap] events failed', String(err))

      return new Response('unavailable', { status: 503, headers: { 'cache-control': 'no-store' } })
    }

    ctx.publicCache = true

    // A urlset with no children is valid, so an empty calendar yields an empty
    // sitemap rather than a 404 the crawler logs as an error.
    const body = urlset(events.map((event) => ({ loc: new URL(`/event/${event.slug}`, ctx.site).href, lastmod: lastmod(event.updated_at) })))

    // The route cache spares the database; crawlers may keep it an hour.
    return xml(body, { 'Cache-Control': 'public, max-age=3600, must-revalidate' })
  },
} satisfies Route

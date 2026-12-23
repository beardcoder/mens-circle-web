/**
 * The sitemap (`/sitemap.xml`): the public pages and every published event page, past
 * ones included (the sitemap is their only link), read at request time.
 */
import { Hono } from 'hono'

import { escapeHtml } from '@lib/html'
import type { AppEnv } from '@lib/page'
import { listEvents } from '@server/db/queries'

/** The public pages a crawler may index (no trailing slash but the root's). */
export const sitemapPaths = ['/', '/event', '/warum-ich-den-maennerkreis-leite', '/teile-deine-erfahrung', '/impressum', '/datenschutz']

/** W3C-datetime for `<lastmod>`; empty when the stored value is unparseable. */
const lastmod = (value: string): string => {
  const time = Date.parse(value)

  return Number.isNaN(time) ? '' : new Date(time).toISOString()
}

/** One `<url>`; an unescaped `&` from a hand-set slug would make the whole document unparseable. */
const entry = (url: URL, modified = ''): string => `<url><loc>${escapeHtml(url.href)}</loc>${modified && `<lastmod>${modified}</lastmod>`}</url>`

export default new Hono<AppEnv>().get('/', (c) => {
  let events

  try {
    events = listEvents({ published: true, newestFirst: true, limit: 1000 })
  } catch (err) {
    // eslint-disable-next-line no-console
    console.error('[sitemap] events failed', String(err))

    return c.text('unavailable', 503, { 'Cache-Control': 'no-store' })
  }

  // A urlset with no events is still valid: an empty calendar yields the pages alone.
  const urls = [
    ...sitemapPaths.map((path) => entry(new URL(path, c.var.site))),
    ...events.map((event) => entry(new URL(`/event/${event.slug}`, c.var.site), lastmod(event.updated_at))),
  ]

  // The page cache spares the database; crawlers may keep it an hour.
  return c.body(`<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${urls.join('')}</urlset>`, 200, {
    'Content-Type': 'application/xml; charset=utf-8',
    'Cache-Control': 'public, max-age=3600, must-revalidate',
  })
})

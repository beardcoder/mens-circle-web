/* eslint-disable no-console */
/** The event pages, listed at request time. */
import type { APIRoute } from 'astro'

import { listEvents } from '@features/events/server/queries'
import { PUBLIC_CACHE } from '@server/public-cache'
import { escapeHtml } from '@lib/html'

export const prerender = false

/** W3C-datetime for `<lastmod>`; falls back to the raw value if unparseable. */
const lastmod = (value: unknown): string => {
  const d = new Date(value instanceof Date ? value : String(value))

  return Number.isNaN(d.getTime()) ? '' : d.toISOString()
}

export const GET: APIRoute = ({ site, cache }) => {
  let events

  try {
    // Every published event page, past ones included (the sitemap is their only link).
    events = listEvents({ published: true, newestFirst: true, limit: 1000 })
  } catch (err) {
    console.error('[sitemap] events failed', String(err))

    return new Response('unavailable', { status: 503, headers: { 'cache-control': 'no-store' } })
  }

  cache.set(PUBLIC_CACHE)

  const urls = events
    .map((event) => {
      // An unescaped `&` from a hand-set slug would make the whole document unparseable.
      const loc = escapeHtml(new URL(`/event/${event.slug}`, site).href)

      return `<url><loc>${loc}</loc><lastmod>${lastmod(event.updated_at)}</lastmod></url>`
    })
    .join('')

  // A urlset with no children is valid, so an empty calendar yields an empty
  // sitemap rather than a 404 the crawler logs as an error.
  const body = `<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${urls}</urlset>`

  return new Response(body, {
    status: 200,
    headers: {
      'content-type': 'application/xml; charset=utf-8',
      // The route cache spares the database; crawlers may keep it an hour.
      'cache-control': 'public, max-age=3600, must-revalidate',
    },
  })
}

import type { PageContext } from '@lib/page'
import { listEvents } from '@server/db/queries'

export const sitemapPaths = ['/', '/event', '/warum-ich-den-maennerkreis-leite', '/teile-deine-erfahrung', '/impressum', '/datenschutz']

const lastmod = (value: string): string => {
  const time = Date.parse(value)

  return Number.isNaN(time) ? '' : new Date(time).toISOString()
}

const Entry = ({ url, modified = '' }: { url: URL; modified?: string }) => (
  <url>
    <loc>{url.href}</loc>
    {modified && <lastmod>{modified}</lastmod>}
  </url>
)

export const GET = (c: PageContext) => {
  let events

  try {
    events = listEvents({ published: true, newestFirst: true, limit: 1000 })
  } catch (err) {
    // eslint-disable-next-line no-console
    console.error('[sitemap] events failed', String(err))

    return c.text('unavailable', 503, { 'Cache-Control': 'no-store' })
  }

  const urlset = (
    <urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
      {sitemapPaths.map((path) => (
        <Entry url={new URL(path, c.var.site)} />
      ))}
      {events.map((event) => (
        <Entry url={new URL(`/event/${event.slug}`, c.var.site)} modified={lastmod(event.updated_at)} />
      ))}
    </urlset>
  )

  return c.body(`<?xml version="1.0" encoding="UTF-8"?>${String(urlset)}`, 200, {
    'Content-Type': 'application/xml; charset=utf-8',
    'Cache-Control': 'public, max-age=3600, must-revalidate',
  })
}

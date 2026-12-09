/**
 * `GET /event/<slug>/flyer.pdf`: the evening's A4 flyer (features/events/server/flyer.ts),
 * shown inline. It carries the venue's full address, which the event page shows too.
 */
import type { APIRoute } from 'astro'

import { readPublishedEvent } from '@features/events/server/public-reads'
import { renderFlyer } from '@features/events/server/flyer'
import { flyerFonts } from '@features/events/server/flyer-fonts'

export const prerender = false

export const GET: APIRoute = async ({ params, site }) => {
  const { status, event } = readPublishedEvent(params.slug ?? '')

  if (!event) {
    return new Response(status === 'not-found' ? 'Zu diesem Termin gibt es keinen Flyer.' : 'Der Termin konnte gerade nicht geladen werden.', {
      status: status === 'not-found' ? 404 : 503,
      headers: { 'content-type': 'text/plain; charset=utf-8', 'cache-control': 'no-store' },
    })
  }

  const pdf = await renderFlyer(event, String(site ?? 'https://mens-circle.de'), flyerFonts)

  return new Response(new Uint8Array(pdf), {
    headers: {
      'content-type': 'application/pdf',
      'content-disposition': `inline; filename="maennerkreis-${event.slug}.pdf"`,
    },
  })
}

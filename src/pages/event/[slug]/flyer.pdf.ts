/**
 * `GET /event/<slug>/flyer.pdf`: the evening's A4 flyer (features/events/flyer.ts),
 * shown inline. It carries the venue's full address, which the event page shows too.
 */
import display from '../../../assets/pdf-fonts/display-800.ttf?inline'
import text from '../../../assets/pdf-fonts/text-400.ttf?inline'
import bold from '../../../assets/pdf-fonts/text-700.ttf?inline'

import type { APIRoute } from 'astro'

import { renderFlyer } from '@features/events/flyer'
import { readPublishedEvent } from '@features/events/server'

/** The flyer's fonts, bundled into the server build (Vite `?inline` gives a data URL). */
const bytes = (dataUrl: string): Buffer => Buffer.from(dataUrl.slice(dataUrl.indexOf(',') + 1), 'base64')
const flyerFonts = { display: bytes(display), text: bytes(text), bold: bytes(bold) }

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

/**
 * `GET /event/<slug>/flyer.pdf`: the evening's A4 flyer (features/events/flyer.ts),
 * shown inline. It carries the venue's full address, which the event page shows too.
 */
import { readFileSync } from 'node:fs'

import { type FlyerFonts, renderFlyer } from '@features/events/flyer'
import { readPublishedEvent } from '@features/events/server'

import { endpoint } from '../http/route'

let fonts: FlyerFonts | undefined

/** The flyer's fonts, read once on the first flyer. */
const flyerFonts = (): FlyerFonts => {
  const font = (file: string): Buffer => readFileSync(new URL(`../assets/pdf-fonts/${file}`, import.meta.url))

  fonts ??= { display: font('display-800.ttf'), text: font('text-400.ttf'), bold: font('text-700.ttf') }

  return fonts
}

export default endpoint({
  async GET(ctx) {
    const { status, event } = readPublishedEvent(ctx.params.slug)

    if (!event) {
      return new Response(status === 'not-found' ? 'Zu diesem Termin gibt es keinen Flyer.' : 'Der Termin konnte gerade nicht geladen werden.', {
        status: status === 'not-found' ? 404 : 503,
        headers: { 'content-type': 'text/plain; charset=utf-8', 'cache-control': 'no-store' },
      })
    }

    const pdf = await renderFlyer(event, String(ctx.site), flyerFonts())

    return new Response(new Uint8Array(pdf), {
      headers: {
        'content-type': 'application/pdf',
        'content-disposition': `inline; filename="maennerkreis-${event.slug}.pdf"`,
      },
    })
  },
})

/**
 * `GET /event/<slug>/flyer.pdf`: the evening's A4 flyer (server/flyer.ts),
 * shown inline. It carries the venue's full address, which the event page shows too.
 */
import { readFileSync } from 'node:fs'

import { Hono } from 'hono'

import type { AppEnv } from '@lib/page'
import { readPublishedEvent } from '@server/db/queries'
import { type FlyerFonts, renderFlyer } from '@server/flyer'

let fonts: FlyerFonts | undefined

/** The flyer's fonts, read once on the first flyer. */
const flyerFonts = (): FlyerFonts => {
  const font = (file: string): Buffer => readFileSync(new URL(`../assets/pdf-fonts/${file}`, import.meta.url))

  fonts ??= { display: font('display-800.ttf'), text: font('text-400.ttf'), bold: font('text-700.ttf') }

  return fonts
}

export default new Hono<AppEnv>().get('/:slug/flyer.pdf', async (c) => {
  const { status, event } = readPublishedEvent(c.req.param('slug'))

  if (!event) {
    return status === 'not-found'
      ? c.text('Zu diesem Termin gibt es keinen Flyer.', 404, { 'Cache-Control': 'no-store' })
      : c.text('Der Termin konnte gerade nicht geladen werden.', 503, { 'Cache-Control': 'no-store' })
  }

  const pdf = await renderFlyer(event, String(c.var.site), flyerFonts())

  return c.body(new Uint8Array(pdf), 200, {
    'Content-Type': 'application/pdf',
    'Content-Disposition': `inline; filename="maennerkreis-${event.slug}.pdf"`,
  })
})

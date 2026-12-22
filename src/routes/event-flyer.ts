/**
 * `GET /event/<slug>/flyer.pdf`: the evening's A4 flyer (server/flyer.ts),
 * shown inline. It carries the venue's full address, which the event page shows too.
 */
import { Hono } from 'hono'

import type { AppEnv } from '@lib/page'
import { readPublishedEvent } from '@server/db/queries'
import { renderFlyer } from '@server/flyer'

export default new Hono<AppEnv>().get('/:slug/flyer.pdf', async (c) => {
  const { status, event } = readPublishedEvent(c.req.param('slug'))

  if (!event) {
    return status === 'not-found'
      ? c.text('Zu diesem Termin gibt es keinen Flyer.', 404, { 'Cache-Control': 'no-store' })
      : c.text('Der Termin konnte gerade nicht geladen werden.', 503, { 'Cache-Control': 'no-store' })
  }

  const pdf = await renderFlyer(event, String(c.var.site))

  return c.body(new Uint8Array(pdf), 200, {
    'Content-Type': 'application/pdf',
    'Content-Disposition': `inline; filename="maennerkreis-${event.slug}.pdf"`,
  })
})

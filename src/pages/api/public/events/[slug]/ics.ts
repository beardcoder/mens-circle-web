/** One published evening as a calendar file: `GET /api/public/events/<slug>/ics`. */
import { buildIcs, calendarEventFrom } from '@lib/ics'
import type { PageContext } from '@lib/page'
import { readPublishedEvent } from '@server/db/queries'

const NO_STORE = { 'Cache-Control': 'no-store' }

export const GET = (c: PageContext) => {
  const slug = c.req.param('slug') ?? ''
  const { event } = readPublishedEvent(slug)
  const ics = event ? buildIcs(calendarEventFrom(event, c.var.site)) : ''

  if (!ics) return c.text('Not found', 404, NO_STORE)

  return c.body(ics, 200, {
    'Content-Type': 'text/calendar; charset=utf-8',
    'Content-Disposition': `inline; filename="maennerkreis-${slug}.ics"`,
  })
}

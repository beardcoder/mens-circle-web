/**
 * One evening for scripts and calendars: `GET /api/public/events/<slug>`, the live
 * seats for the registration form (the page renders the same snapshot first), and
 * `GET /api/public/events/<slug>/ics`, the evening as a calendar file.
 */
import { Hono } from 'hono'

import { toPublicEvent } from '@lib/event'
import { buildIcs, calendarEventFrom } from '@lib/ics'
import type { AppEnv } from '@lib/page'
import { readPublishedEvent } from '@server/db/queries'

const NO_STORE = { 'Cache-Control': 'no-store' }

export default new Hono<AppEnv>()
  .get('/:slug', (c) => {
    const { status, event } = readPublishedEvent(c.req.param('slug'))

    if (status === 'not-found') return c.json({ message: 'Dieser Termin wurde nicht gefunden.' }, 404, NO_STORE)

    if (!event) return c.json({ message: 'Der Termin ist gerade nicht abrufbar.' }, 503, NO_STORE)

    return c.json(toPublicEvent(event))
  })
  /**
   * The event page's "Apple/Outlook" button and the confirmation mails (`icsUrl`) link
   * here. Served `inline` from a real URL: iOS Safari hands a `text/calendar` response
   * to the Calendar app ("Hinzufügen"), but cannot open a `data:` link or honour
   * `download`. It carries the venue's full address, which the event page shows too.
   */
  .get('/:slug/ics', (c) => {
    const slug = c.req.param('slug')
    const { event } = readPublishedEvent(slug)
    const ics = event ? buildIcs(calendarEventFrom(event, c.var.site)) : ''

    if (!ics) return c.text('Not found', 404, NO_STORE)

    return c.body(ics, 200, {
      'Content-Type': 'text/calendar; charset=utf-8',
      'Content-Disposition': `inline; filename="maennerkreis-${slug}.ics"`,
    })
  })

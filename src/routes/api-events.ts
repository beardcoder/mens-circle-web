/**
 * One evening for scripts and calendars: `GET /api/public/events/<slug>`, the live
 * seats for the registration form (the page renders the same snapshot first), and
 * `GET /api/public/events/<slug>/ics`, the evening as a calendar file.
 */
import { toPublicEvent } from '@features/events/event'
import { buildIcs, calendarEventFrom } from '@features/events/ics'
import { readPublishedEvent } from '@features/events/server'

import { endpoint } from '../http/route'

const failure = (status: number, message: string): Response => Response.json({ message }, { status, headers: { 'Cache-Control': 'no-store' } })

export const eventJson = endpoint({
  GET(ctx) {
    const { status, event } = readPublishedEvent(ctx.params.slug)

    if (status === 'not-found') return failure(404, 'Dieser Termin wurde nicht gefunden.')

    if (!event) return failure(503, 'Der Termin ist gerade nicht abrufbar.')

    ctx.publicCache = true

    return Response.json(toPublicEvent(event), { headers: { 'X-Content-Type-Options': 'nosniff' } })
  },
})

/**
 * The event page's "Apple/Outlook" button and the confirmation mails (`icsUrl`) link
 * here. Served `inline` from a real URL: iOS Safari hands a `text/calendar` response
 * to the Calendar app ("Hinzufügen"), but cannot open a `data:` link or honour
 * `download`. It carries the venue's full address, which the event page shows too.
 */
export const eventCalendar = endpoint({
  GET(ctx) {
    const { event } = readPublishedEvent(ctx.params.slug)
    const ics = event ? buildIcs(calendarEventFrom(event, ctx.site)) : ''

    if (!ics) return new Response('Not found', { status: 404, headers: { 'cache-control': 'no-store' } })

    return new Response(ics, {
      status: 200,
      headers: {
        'content-type': 'text/calendar; charset=utf-8',
        'content-disposition': `inline; filename="maennerkreis-${ctx.params.slug}.ics"`,
      },
    })
  },
})

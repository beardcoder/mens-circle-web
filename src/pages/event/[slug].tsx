/** `/event/<slug>`: one evening, its invitation, the sign-up beside the conversation, and the meeting place. */
import type { EventRecord } from '@lib/event'
import { breadcrumbSchema, buildEventMeta, buildEventSchema } from '@lib/event-seo'
import { currentPage, type Loaded, type PageContext } from '@lib/page'
import { eventDay, formatDateShort, formatTimeRange } from '@lib/time'
import { readPublishedEvent } from '@server/db/queries'

import LinkBand from '@components/site/blocks/LinkBand'
import EventIntro from '@components/site/event/EventIntro'
import EventMapSection from '@components/site/event/EventMapSection'
import EventStory from '@components/site/event/EventStory'
import type { SitePageProps } from '@layouts/SiteLayout'

const hasPlace = (event: EventRecord): boolean => !!(event.location || event.street || event.city || (event.latitude !== null && event.longitude !== null))

export const load = (c: PageContext) => {
  const { status, event } = readPublishedEvent(c.req.param('slug') ?? '')

  if (status === 'not-found') return c.redirect('/event')

  if (!event) {
    return c.text('Der Termin ist gerade nicht abrufbar. Bitte versuche es später erneut.', 503, { 'Cache-Control': 'no-store', 'Retry-After': '30' })
  }

  return { event }
}

export const metadata = ({ event }: Loaded<typeof load>): SitePageProps => {
  const siteUrl = currentPage().site

  // This is the page people forward, so the preview answers "when, where, still a
  // seat?" without anyone opening the link.
  const meta = buildEventMeta(event)

  // No `ogType="event"`: Open Graph never registered that type, so every scraper
  // falls back to "website". The Event JSON-LD below carries the event-ness.
  const eventSchema = buildEventSchema(event, siteUrl, meta)

  // /event carries the first two levels; without this the individual date sits
  // outside the site's hierarchy.
  const breadcrumbs = breadcrumbSchema(siteUrl, [
    ['Termine', new URL('/event', siteUrl).href],
    [meta.ogTitle, new URL(`/event/${event.slug}`, siteUrl).href],
  ])

  return {
    title: meta.title,
    description: meta.description,
    ogTitle: meta.ogTitle,
    socialDetails: meta.details,
    schemas: [eventSchema, breadcrumbs],
    headerEventTime: {
      day: eventDay(event.event_date),
      date: formatDateShort(event.event_date),
      hours: formatTimeRange(event.start_time, event.end_time),
    },
    headerAction: event.is_past || event.is_full ? undefined : { href: '#anmeldung', label: 'Anmelden' },
  }
}

export default function EventPage({ event }: Loaded<typeof load>) {
  return (
    <>
      <EventIntro event={event} />
      <EventStory event={event} />

      {hasPlace(event) && <EventMapSection event={event} />}
      <LinkBand
        title="Den Kreis kennenlernen"
        titleId="weiter-title"
        items={[
          ...(event.is_past ? [{ href: '/event#benachrichtigung', title: 'Termine per E-Mail erhalten' }] : []),
          { href: '/#abend', title: 'Ablauf eines Männerkreises' },
          { href: '/warum-ich-den-maennerkreis-leite', title: 'Warum ich den Männerkreis leite' },
        ]}
      />
    </>
  )
}

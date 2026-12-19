/** `/event/<slug>`: one evening, its invitation, the sign-up beside the conversation, and the meeting place. */
import { type EventRecord, splitFee, toPublicEvent } from '@lib/event'
import { breadcrumbSchema, buildEventMeta, buildEventSchema } from '@lib/event-seo'
import { eventDay, formatDateShort, formatTimeRange } from '@lib/time'
import { readPublishedEvent } from '@server/db/queries'

import LinkBand from '@components/site/blocks/LinkBand'
import EventIntro from '@components/site/event/EventIntro'
import EventMapSection from '@components/site/event/EventMapSection'
import EventRegister from '@components/site/event/EventRegister'
import EventStory from '@components/site/event/EventStory'
import SiteLayout from '@layouts/SiteLayout'

import { page, type Posted, redirect } from '../http/route'

const hasPlace = (event: EventRecord): boolean => !!(event.location || event.street || event.city || (event.latitude !== null && event.longitude !== null))

/** The registration's answer for the form and, after a refusal, what was typed. */
const answerOf = (posted: Posted | undefined) => ({
  result: posted ? (posted.ok ? { message: posted.message } : { error: posted.error, fields: posted.fields }) : null,
  values: posted && !posted.ok ? posted.values : {},
})

export default page({
  actions: ['registration.register'],

  view(ctx) {
    // One page per event, read on a route-cache miss, so a new or edited event is live at once.
    const { status, event } = readPublishedEvent(ctx.params.slug)

    if (status === 'not-found') return redirect('/event')

    if (!event) {
      return new Response('Der Termin ist gerade nicht abrufbar. Bitte versuche es später erneut.', {
        status: 503,
        headers: { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store', 'Retry-After': '30' },
      })
    }

    // The registration posted without JavaScript: answer on this page, never from or into the cache.
    const posted = ctx.form?.action === 'registration.register' ? ctx.form : undefined

    if (posted) {
      ctx.headers.set('Cache-Control', 'private, no-store')
    } else {
      ctx.publicCache = true
    }

    const { result, values } = answerOf(posted)
    const siteUrl = ctx.site

    // This is the page people forward, so the preview answers "when, where, still a
    // seat?" without anyone opening the link.
    const meta = buildEventMeta(event, siteUrl)

    // No `ogType="event"`: Open Graph never registered that type, so every scraper
    // falls back to "website". The Event JSON-LD below carries the event-ness.
    const eventSchema = buildEventSchema(event, siteUrl, meta)

    // /event carries the first two levels; without this the individual date sits
    // outside the site's hierarchy.
    const breadcrumbs = breadcrumbSchema(siteUrl, [
      ['Termine', new URL('/event', siteUrl).href],
      [meta.ogTitle, new URL(`/event/${event.slug}`, siteUrl).href],
    ])

    return (
      <SiteLayout
        title={meta.title}
        description={meta.description}
        ogTitle={meta.ogTitle}
        ogImageAlt={meta.imageAlt}
        socialDetails={meta.details}
        schemas={[eventSchema, breadcrumbs]}
        headerEventTime={{
          day: eventDay(event.event_date),
          date: formatDateShort(event.event_date),
          hours: formatTimeRange(event.start_time, event.end_time),
        }}
        headerAction={event.is_past || event.is_full ? undefined : { href: '#anmeldung', label: 'Anmelden' }}
      >
        {/* Invitation and date, the conversation beside the signup, then the meeting place. */}
        <EventIntro event={event}>
          <EventRegister event={toPublicEvent(event)} contribution={splitFee(event.cost_basis)} result={result} values={values} />
        </EventIntro>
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
      </SiteLayout>
    )
  },
})

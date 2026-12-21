/** `/admin/termine/:id`: one evening for the host: its seats, its list, someone seated by hand and a message to everyone on it. */
import { desc, eq } from 'drizzle-orm'
import { Hono } from 'hono'

import type { EventRecord } from '@lib/event'
import { fullAddress } from '@lib/format'
import type { AppEnv } from '@lib/page'
import { holdsASeat, type RegistrationRecord } from '@lib/registration'
import SeatBar, { freeSeatLabel } from '@components/shared/SeatBar'
import { formatDateLong, formatInstant, formatTimeRange } from '@lib/time'
import { button, cx, link } from '@lib/ui'
import { backOfficeNote } from '@server/back-office'
import { mailConfigured } from '@server/config'
import { db } from '@server/db/client'
import { findEvent, listRegistrations } from '@server/db/queries'
import { eventMessages } from '@server/db/schema'

import Action from '@components/admin/Action'
import MessageForm from '@components/admin/MessageForm'
import RegistrationRow from '@components/admin/RegistrationRow'
import SeatForm from '@components/admin/SeatForm'

/** The messages sent to the evening's list, newest first. */
const listMessages = (eventId: string) =>
  db().select().from(eventMessages).where(eq(eventMessages.event_id, eventId)).orderBy(desc(eventMessages.sent_at)).all()

const quiet = cx(link, 'inline-flex min-h-11 items-center text-base font-bold')
const heading = 'font-display text-xl font-extrabold text-fg'

/** The list: who holds a seat, then who gave theirs back. */
function People({ event, seated, others }: { event: EventRecord; seated: RegistrationRecord[]; others: RegistrationRecord[] }) {
  const allAddresses = seated.map((registration) => registration.email).join(',')

  return (
    <section aria-labelledby="people-title" class="mt-group">
      <div class="flex flex-wrap items-baseline justify-between gap-x-4 border-b-2 border-line-bold pb-2">
        <h2 id="people-title" class={heading}>
          Angemeldet ({seated.length})
        </h2>
        {seated.length > 0 && (
          <span class="flex gap-x-5">
            <a href={`mailto:?bcc=${encodeURIComponent(allAddresses)}`} class={quiet}>
              Mail-App
            </a>
            <a href={`/admin/termine/${event.id}/teilnehmer.csv`} class={quiet}>
              CSV
            </a>
          </span>
        )}
      </div>
      {seated.length > 0 ? (
        <ul role="list">
          {seated.map((registration) => (
            <RegistrationRow registration={registration} seated />
          ))}
        </ul>
      ) : (
        <p class="pt-4 text-md text-fg-soft">Noch niemand.</p>
      )}

      {others.length > 0 && (
        <>
          <h3 class="mt-8 border-b-2 border-line-bold pb-2 font-sans text-base font-bold text-fg-muted">Ohne Platz ({others.length})</h3>
          <ul role="list">
            {others.map((registration) => (
              <RegistrationRow registration={registration} seated={false} />
            ))}
          </ul>
        </>
      )}
    </section>
  )
}

/** Someone seated by hand, also on a full evening. */
function AddPerson({ event }: { event: EventRecord }) {
  return (
    <section aria-labelledby="add-title" class="border-t-2 border-line-bold pt-4">
      <h2 id="add-title" class={heading}>
        Jemanden eintragen
      </h2>
      <SeatForm event={event.id} notify={!event.is_past} full={event.is_full} />
    </section>
  )
}

/** A message to everyone who holds a seat, and the ones sent before. */
function Message({ event, seats, messages, mailReady }: { event: EventRecord; seats: number; messages: ReturnType<typeof listMessages>; mailReady: boolean }) {
  return (
    <section aria-labelledby="message-title" class="border-t-2 border-line-bold pt-4">
      <h2 id="message-title" class={heading}>
        Nachricht an alle Angemeldeten
      </h2>
      {!mailReady && <p class="mt-3 text-base font-bold text-danger">Ohne listmonk geht keine Nachricht raus.</p>}
      <MessageForm event={event.id} seats={seats} />

      {messages.length > 0 && (
        <ul role="list" class="mt-6 border-t border-line-strong">
          {messages.map((message) => (
            <li class="border-b border-line-strong">
              <details>
                <summary class="min-h-11 py-2.5 text-base text-fg">
                  <span class="font-bold">{message.subject}</span>
                  <span class="block text-sm text-fg-muted">
                    {formatInstant(message.sent_at)} · an {message.recipients}
                    {message.failed > 0 && `, ${message.failed} fehlgeschlagen`}
                  </span>
                </summary>
                <p class="pb-4 text-base whitespace-pre-line text-fg-soft">{message.body}</p>
              </details>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}

export default new Hono<AppEnv>().get('/:id', (c) => {
  const event = findEvent(c.req.param('id'))

  if (!event) return c.redirect('/admin/termine')

  const registrations = listRegistrations(event.id)
  const seated = registrations.filter((registration) => holdsASeat(registration.status))
  const others = registrations.filter((registration) => !holdsASeat(registration.status))
  const messages = listMessages(event.id)
  const over = event.seats_taken - event.max_participants
  const state = !event.is_published ? 'Entwurf, öffentlich nicht zu sehen' : event.is_past ? 'Hat stattgefunden' : 'Öffentlich'
  const details = [
    formatTimeRange(event.start_time, event.end_time),
    event.title,
    event.location,
    fullAddress({ street: event.street, postalCode: event.postal_code, city: event.city }),
  ]
    .filter(Boolean)
    .join(' · ')
  const seatText =
    over > 0
      ? `${event.seats_taken} angemeldet, ${over} über der Grenze von ${event.max_participants}`
      : `${event.seats_taken} von ${event.max_participants} belegt · ${freeSeatLabel(event.available_spots)}`

  return c.render(
    <>
      <div class="grid gap-group lg:grid-cols-12 lg:gap-x-grid">
        <div class="min-w-0 lg:col-span-7">
          <p class="text-base font-semibold text-fg-muted">{state}</p>
          <h1 class="mt-2 text-sub text-fg">{formatDateLong(event.event_date)}</h1>
          <p class="mt-3 text-md text-fg-soft">{details}</p>

          <SeatBar class="mt-6" seats={{ total: event.max_participants, free: event.available_spots }} text={seatText} />

          <div class="mt-6 flex flex-wrap gap-3">
            <a href={`/admin/termine/${event.id}/bearbeiten`} class={cx(button({ size: 'sm' }), 'max-sm:flex-1')}>
              Bearbeiten
            </a>
            <Action
              action={event.is_published ? '/admin/api/termin/zurueckziehen' : '/admin/api/termin/veroeffentlichen'}
              name={event.is_published ? 'event-unpublish' : 'event-publish'}
              record={event.id}
              label={event.is_published ? 'Zurückziehen' : 'Veröffentlichen'}
              look={button({ variant: 'secondary', size: 'sm', block: true })}
              class="max-sm:flex-1"
            />
          </div>
          <div class="mt-2 flex flex-wrap gap-x-5">
            {event.is_published && (
              <>
                <a href={`/event/${event.slug}`} class={quiet}>
                  Öffentliche Seite
                </a>
                <a href={`/event/${event.slug}/flyer.pdf`} class={quiet}>
                  Flyer
                </a>
              </>
            )}
            <a href={`/admin/termine/neu?von=${event.id}`} class={quiet}>
              Als neuen Termin kopieren
            </a>
          </div>

          <People event={event} seated={seated} others={others} />
        </div>

        <div class="grid min-w-0 content-start gap-group lg:col-span-5">
          <AddPerson event={event} />
          <Message event={event} seats={seated.length} messages={messages} mailReady={mailConfigured()} />
        </div>
      </div>
    </>,
    { title: formatDateLong(event.event_date), current: 'termine', back: { href: '/admin/termine', label: 'Termine' }, note: backOfficeNote(c) },
  )
})

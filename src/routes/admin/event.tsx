/** `/admin/termine/:id`: one evening for the host: its seats, its list, someone seated by hand and a message to everyone on it. */
import { desc, eq } from 'drizzle-orm'

import type { EventRecord } from '@lib/event'
import { fullAddress } from '@lib/format'
import { holdsASeat, type RegistrationRecord } from '@lib/registration'
import { freeSeatLabel } from '@lib/seats'
import { formatDateLong, formatInstant, formatTimeRange } from '@lib/time'
import { button, checkbox, control, cx, link } from '@lib/ui'
import { backOfficeNote } from '@server/back-office'
import { mailConfigured } from '@server/config'
import { db } from '@server/db/client'
import { findEvent, listRegistrations } from '@server/db/queries'
import { eventMessages } from '@server/db/schema'

import RegistrationRow from '@components/admin/RegistrationRow'
import Field from '@components/shared/Field'
import SeatBar from '@components/shared/SeatBar'
import FormStatus from '@components/site/forms/FormStatus'
import AdminLayout from '@layouts/AdminLayout'

import { page, redirect } from '../../http/route'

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
      <form
        id="add"
        method="post"
        action="/admin/api/anmeldung/anlegen"
        data-form="registration-add"
        class="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2"
      >
        <input type="hidden" name="event" value={event.id} />
        <Field for="add-first_name" label="Vorname" errorId="add-first_name-error">
          <input
            id="add-first_name"
            name="first_name"
            type="text"
            required
            maxlength="100"
            autocomplete="off"
            class={control('sm')}
            aria-describedby="add-first_name-error"
          />
        </Field>
        <Field for="add-last_name" label="Nachname" optional errorId="add-last_name-error">
          <input
            id="add-last_name"
            name="last_name"
            type="text"
            maxlength="100"
            autocomplete="off"
            class={control('sm')}
            aria-describedby="add-last_name-error"
          />
        </Field>
        <Field for="add-email" label="E-Mail" errorId="add-email-error">
          <input
            id="add-email"
            name="email"
            type="email"
            required
            maxlength="200"
            autocomplete="off"
            class={control('sm')}
            aria-describedby="add-email-error"
          />
        </Field>
        <Field for="add-phone" label="Telefon" optional errorId="add-phone-error">
          <input id="add-phone" name="phone" type="tel" maxlength="50" autocomplete="off" class={control('sm')} aria-describedby="add-phone-error" />
        </Field>
        <label class="flex items-start gap-3 text-base text-fg sm:col-span-2 lg:col-span-1 xl:col-span-2">
          <input type="checkbox" name="notify" value="1" checked={!event.is_past} class={checkbox} />
          <span>Bestätigung per E-Mail senden</span>
        </label>
        <div class="grid gap-4 sm:col-span-2 lg:col-span-1 xl:col-span-2">
          <button type="submit" class={cx(button({ variant: 'secondary', size: 'sm' }), 'w-fit')}>
            Eintragen
          </button>
          <FormStatus form="add" />
        </div>
        {event.is_full && (
          <p class="text-sm text-fg-muted sm:col-span-2 lg:col-span-1 xl:col-span-2">Der Abend ist voll. Du kannst trotzdem jemanden dazusetzen.</p>
        )}
      </form>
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
      <form id="message" method="post" action="/admin/api/termin/nachricht" data-form="message" class="mt-4 grid gap-4">
        <input type="hidden" name="event" value={event.id} />
        <Field for="message-subject" label="Betreff" errorId="message-subject-error">
          <input id="message-subject" name="subject" type="text" required maxlength="150" class={control('sm')} aria-describedby="message-subject-error" />
        </Field>
        <Field
          for="message-body"
          label="Text"
          hint="Die Anrede „Hallo Vorname“, dein Gruß, der Termin und der Absagelink stehen von selbst dabei."
          errorId="message-body-error"
        >
          <textarea
            id="message-body"
            name="body"
            required
            rows="7"
            maxlength="5000"
            class={control('sm', 'multiline')}
            aria-describedby="message-body-error"
          ></textarea>
        </Field>
        <button type="submit" disabled={seats === 0} class={cx(button({ size: 'sm' }), 'w-fit')}>
          {seats === 1 ? 'An eine Person senden' : `An ${seats} Personen senden`}
        </button>
        <FormStatus form="message" />
      </form>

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

export default page((ctx) => {
  const event = findEvent(ctx.params.id ?? '')

  if (!event) return redirect('/admin/termine')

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

  return (
    <AdminLayout title={formatDateLong(event.event_date)} current="termine" back={{ href: '/admin/termine', label: 'Termine' }} note={backOfficeNote(ctx)}>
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
            <form
              method="post"
              action={event.is_published ? '/admin/api/termin/zurueckziehen' : '/admin/api/termin/veroeffentlichen'}
              data-form={event.is_published ? 'event-unpublish' : 'event-publish'}
              class="max-sm:flex-1"
            >
              <input type="hidden" name="id" value={event.id} />
              <button type="submit" class={button({ variant: 'secondary', size: 'sm', block: true })}>
                {event.is_published ? 'Zurückziehen' : 'Veröffentlichen'}
              </button>
            </form>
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
    </AdminLayout>
  )
})

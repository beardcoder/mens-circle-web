/** `/admin/teilnehmer/:id`: one person: how to reach him, his evenings, his details, and deleting him. */
import { desc, eq, getTableColumns } from 'drizzle-orm'
import { type EventRecord, eventFromRow } from '@lib/event'
import { phoneLinks } from '@lib/format'
import type { Loaded, PageContext } from '@lib/page'
import { holdsASeat, type RegistrationRecord } from '@lib/registration'
import { formatDateLong } from '@lib/time'
import { button, cx } from '@lib/ui'
import { db } from '@server/db/client'
import { registrationColumns } from '@server/db/queries'
import { events, participants, registrations } from '@server/db/schema'

import Action from '@components/admin/Action'
import PersonForm from '@components/admin/PersonForm'
import type { AdminPageProps } from '@layouts/AdminLayout'

const findParticipant = (id: string) => db().select().from(participants).where(eq(participants.id, id)).get() ?? null

/** A person's registrations with their evenings, newest evening first (seat counts are not read here). */
const listRegistrationsOfParticipant = (participantId: string): Array<{ registration: RegistrationRecord; event: EventRecord }> =>
  db()
    .select({ registration: registrationColumns, event: getTableColumns(events) })
    .from(registrations)
    .innerJoin(participants, eq(participants.id, registrations.participant_id))
    .innerJoin(events, eq(events.id, registrations.event_id))
    .where(eq(registrations.participant_id, participantId))
    .orderBy(desc(events.event_date))
    .all()
    .map(({ registration, event }) => ({ registration, event: eventFromRow(event) }))

const chip = 'inline-flex min-h-11 items-center border-2 border-line-bold px-3 text-base font-bold text-fg hover:bg-fg hover:text-surface'

export const load = (c: PageContext) => {
  const person = findParticipant(c.req.param('id') ?? '')

  if (!person) return c.redirect('/admin/teilnehmer')

  return { person }
}

export const metadata = ({ person }: Loaded<typeof load>): AdminPageProps => ({
  title: `${person.first_name} ${person.last_name}`,
  current: 'teilnehmer',
  back: { href: '/admin/teilnehmer', label: 'Teilnehmer' },
})

export default function Person({ person }: Loaded<typeof load>) {
  const evenings = listRegistrationsOfParticipant(person.id)
  const phone = phoneLinks(person.phone)

  return (
    <>
      <h1 class="text-sub wrap-anywhere text-fg">
        {person.first_name} {person.last_name}
      </h1>
      <div class="mt-4 flex flex-wrap gap-2">
        {phone && (
          <>
            <a href={phone.tel} class={chip}>
              Anrufen
            </a>
            <a href={phone.whatsapp} rel="noopener noreferrer" target="_blank" class={chip}>
              WhatsApp
            </a>
          </>
        )}
        <a href={`mailto:${person.email}`} class={chip}>
          E-Mail
        </a>
      </div>

      <div class="mt-group grid gap-group lg:grid-cols-12 lg:gap-x-grid">
        <section aria-labelledby="evenings-title" class="min-w-0 lg:col-span-7">
          <h2 id="evenings-title" class="border-b-2 border-line-bold pb-2 font-display text-xl font-extrabold text-fg">
            Abende
          </h2>
          <ul role="list">
            {evenings.map(({ registration, event }) => (
              <li class="border-b border-line-strong">
                <a href={`/admin/termine/${event.id}`} class="grid min-h-14 content-center py-3">
                  <span class="text-md font-bold text-fg">{formatDateLong(event.event_date)}</span>
                  <span class="text-sm text-fg-muted">
                    {[event.title, holdsASeat(registration.status) ? 'angemeldet' : 'abgesagt', registration.note].filter(Boolean).join(' · ')}
                  </span>
                </a>
              </li>
            ))}
          </ul>
        </section>

        <section aria-labelledby="data-title" class="min-w-0 lg:col-span-5">
          <h2 id="data-title" class="border-b-2 border-line-bold pb-2 font-display text-xl font-extrabold text-fg">
            Angaben
          </h2>
          <PersonForm person={{ id: person.id, first_name: person.first_name, last_name: person.last_name, email: person.email, phone: person.phone }} />

          <details class="mt-8 border-t-2 border-line-bold pt-4">
            <summary class="min-h-11 text-base font-bold text-danger">Person löschen …</summary>
            <div class="mt-2 grid gap-3">
              <p class="text-base text-fg-soft">Löscht alle Angaben und jede Anmeldung dieser Person, auch für kommende Abende. Niemand wird benachrichtigt.</p>
              <Action
                action="/admin/api/teilnehmer/loeschen"
                record={person.id}
                label="Endgültig löschen"
                look={cx(button({ variant: 'secondary', size: 'sm' }), 'w-fit')}
              />
            </div>
          </details>
        </section>
      </div>
    </>
  )
}

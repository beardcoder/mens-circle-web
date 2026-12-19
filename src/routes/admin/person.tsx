/** `/admin/teilnehmer/:id`: one person: how to reach him, his evenings, his details, and deleting him. */
import { desc, eq, getTableColumns } from 'drizzle-orm'

import { type EventRecord, eventFromRow } from '@lib/event'
import { phoneLinks } from '@lib/format'
import { formAction } from '@lib/form-action'
import { holdsASeat, type RegistrationRecord } from '@lib/registration'
import { formatDateLong } from '@lib/time'
import { button, control, cx } from '@lib/ui'
import { backOfficeNote, formState } from '@server/back-office'
import { db } from '@server/db/client'
import { registrationColumns } from '@server/db/queries'
import { events, participants, registrations } from '@server/db/schema'

import Field from '@components/shared/Field'
import AdminLayout from '@layouts/AdminLayout'

import { page, redirect } from '../../http/route'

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

export default page({
  actions: ['participant.update', 'participant.remove', 'session.signOut'],

  view(ctx) {
    const person = findParticipant(ctx.params.id ?? '')

    if (!person) return redirect('/admin/teilnehmer')

    /** Only a refusal renders here after a POST; an address taken by someone else is the address field's error. */
    const refused = ctx.form?.action === 'participant.update' && !ctx.form.ok ? ctx.form : undefined
    const form = formState(ctx.form, 'participant.update', () => ({
      first_name: person.first_name,
      last_name: person.last_name,
      email: person.email,
      phone: person.phone,
    }))
    const { values } = form
    const errors: Record<string, string> = refused?.status === 409 ? { email: refused.error } : form.errors
    const evenings = listRegistrationsOfParticipant(person.id)
    const phone = phoneLinks(person.phone)

    const input = (name: string) => ({
      id: `person-${name}`,
      name,
      value: values[name] ?? '',
      class: control('sm'),
      'aria-invalid': errors[name] ? ('true' as const) : undefined,
      'aria-describedby': `person-${name}-error`,
    })

    return (
      <AdminLayout
        title={`${person.first_name} ${person.last_name}`}
        current="teilnehmer"
        back={{ href: '/admin/teilnehmer', label: 'Teilnehmer' }}
        note={backOfficeNote(ctx)}
      >
        <h1 safe class="text-sub wrap-anywhere text-fg">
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
                    <span safe class="text-sm text-fg-muted">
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
            <form method="post" action={formAction('participant.update')} class="mt-4 grid gap-4" novalidate>
              <input type="hidden" name="id" value={person.id} />
              <Field for="person-first_name" label="Vorname" errorId="person-first_name-error" error={errors.first_name}>
                <input type="text" required maxlength="100" {...input('first_name')} />
              </Field>
              <Field for="person-last_name" label="Nachname" optional errorId="person-last_name-error">
                <input type="text" maxlength="100" {...input('last_name')} />
              </Field>
              <Field for="person-email" label="E-Mail" errorId="person-email-error" error={errors.email}>
                <input type="email" required maxlength="200" {...input('email')} />
              </Field>
              <Field for="person-phone" label="Telefon" optional errorId="person-phone-error">
                <input type="tel" maxlength="50" {...input('phone')} />
              </Field>
              <button type="submit" class={cx(button({ size: 'sm' }), 'w-fit')}>
                Speichern
              </button>
            </form>

            <details class="mt-8 border-t-2 border-line-bold pt-4">
              <summary class="min-h-11 text-base font-bold text-danger">Person löschen …</summary>
              <form method="post" action={formAction('participant.remove')} class="mt-2 grid gap-3">
                <input type="hidden" name="id" value={person.id} />
                <p class="text-base text-fg-soft">
                  Löscht alle Angaben und jede Anmeldung dieser Person, auch für kommende Abende. Niemand wird benachrichtigt.
                </p>
                <button type="submit" class={cx(button({ variant: 'secondary', size: 'sm' }), 'w-fit')}>
                  Endgültig löschen
                </button>
              </form>
            </details>
          </section>
        </div>
      </AdminLayout>
    )
  },
})

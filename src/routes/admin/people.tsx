/** `/admin/teilnehmer`: everyone on a list, now or before; `?q=` searches name, address and phone. */
import { and, count, eq, like, max, or, sql } from 'drizzle-orm'

import site from '@data/site.json'
import { formatDateShort } from '@lib/time'
import { button, control, rowDisc } from '@lib/ui'
import { backOfficeNote } from '@server/back-office'
import { config } from '@server/config'
import { db } from '@server/db/client'
import { byName, events, participants, registrations, seatHeld } from '@server/db/schema'

import AdminLayout from '@layouts/AdminLayout'

import { page } from '../../http/route'
import { Arrow } from '../../icons'

/** Everyone, by name, with the evenings they held a seat on (among those still stored) and the day of the latest; `search` matches name, address or phone. */
const listParticipants = (search = '') => {
  const term = `%${search.trim().replace(/[%_]/g, '')}%`

  return db()
    .select({
      id: participants.id,
      first_name: participants.first_name,
      last_name: participants.last_name,
      email: participants.email,
      evenings: count(events.id),
      last_day: max(sql<string>`substr(${events.event_date}, 1, 10)`),
    })
    .from(participants)
    .leftJoin(registrations, and(eq(registrations.participant_id, participants.id), seatHeld))
    .leftJoin(events, eq(events.id, registrations.event_id))
    .where(or(like(sql`${participants.first_name} || ' ' || ${participants.last_name}`, term), like(participants.email, term), like(participants.phone, term)))
    .groupBy(participants.id)
    .orderBy(byName(participants.first_name), byName(participants.last_name))
    .all()
}

export default page({
  actions: ['session.signOut'],

  view(ctx) {
    const search = (ctx.url.searchParams.get('q') ?? '').trim().slice(0, 100)
    const people = listParticipants(search)

    return (
      <AdminLayout title="Teilnehmer" current="teilnehmer" note={backOfficeNote(ctx)}>
        <h1 class="text-sub text-fg">Teilnehmer</h1>
        <p class="mt-3 max-w-measure text-base text-fg-muted">
          Wer für einen Abend auf der Liste steht oder stand. {config.RETENTION_DAYS} Tage nach einem Abend löscht {site.siteName} die Anmeldungen von selbst,
          und mit der letzten auch die Person.
        </p>

        <form method="get" role="search" class="mt-6 flex max-w-form gap-2">
          <label for="people-search" class="sr-only">
            Suchen
          </label>
          <input id="people-search" name="q" type="search" value={search} placeholder="Name, E-Mail oder Telefon" class={control('sm')} />
          <button type="submit" class={button({ variant: 'secondary', size: 'sm' })}>
            Suchen
          </button>
        </form>

        {people.length > 0 ? (
          <ul role="list" class="mt-6 border-t-2 border-line-bold">
            {people.map((person) => (
              <li class="border-b border-line-strong">
                <a href={`/admin/teilnehmer/${person.id}`} class="group/row grid min-h-14 grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 py-3">
                  <span class="min-w-0">
                    <span safe class="block text-md font-bold wrap-anywhere text-fg">
                      {person.first_name} {person.last_name}
                    </span>
                    <span safe class="block text-sm wrap-anywhere text-fg-muted">
                      {[
                        person.email,
                        person.evenings === 1 ? '1 Abend' : `${person.evenings} Abende`,
                        person.last_day && `zuletzt ${formatDateShort(person.last_day)}`,
                      ]
                        .filter(Boolean)
                        .join(' · ')}
                    </span>
                  </span>
                  <span aria-hidden="true" class={rowDisc}>
                    <Arrow class="size-4" />
                  </span>
                </a>
              </li>
            ))}
          </ul>
        ) : (
          <p class="mt-6 border-t-2 border-line-bold pt-4 text-md text-fg-soft">{search ? 'Niemand gefunden.' : 'Noch niemand.'}</p>
        )}
      </AdminLayout>
    )
  },
})

/** `/admin/teilnehmer`: everyone on a list, now or before; `?q=` searches name, address and phone. */
import site from '@data/site.json'
import { listParticipants } from '@features/participants/server'
import { formatDateShort } from '@lib/time'
import { button, control, rowDisc } from '@lib/ui'
import { backOfficeNote } from '@server/back-office'
import { config } from '@server/config'

import AdminLayout from '@layouts/AdminLayout'

import { page } from '../../http/route'
import { Arrow } from '../../icons'

export default page({
  actions: ['session.signOut'],

  load(ctx) {
    const search = (ctx.url.searchParams.get('q') ?? '').trim().slice(0, 100)

    return { note: backOfficeNote(ctx), search, people: listParticipants(search), retentionDays: config.RETENTION_DAYS }
  },

  view: ({ note, search, people, retentionDays }) => (
    <AdminLayout title="Teilnehmer" current="teilnehmer" note={note}>
      <h1 class="text-sub text-fg">Teilnehmer</h1>
      <p class="mt-3 max-w-measure text-base text-fg-muted">
        Wer für einen Abend auf der Liste steht oder stand. {retentionDays} Tage nach einem Abend löscht {site.siteName} die Anmeldungen von selbst, und mit der
        letzten auch die Person.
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
                  <span class="block text-md font-bold wrap-anywhere text-fg">
                    {person.first_name} {person.last_name}
                  </span>
                  <span class="block text-sm wrap-anywhere text-fg-muted">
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
  ),
})

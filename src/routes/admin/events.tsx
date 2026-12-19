/** `/admin/termine`: the coming evenings, drafts included, and the last fifty past ones. */
import { listEvents } from '@features/events/server'
import { cx } from '@lib/jsx'
import { todayBerlin } from '@lib/time'
import { button } from '@lib/ui'
import { backOfficeNote } from '@server/back-office'

import EventRow from '@components/admin/EventRow'
import AdminLayout from '@layouts/AdminLayout'

import { page } from '../../http/route'

export default page({
  actions: ['session.signOut'],

  load(ctx) {
    const today = todayBerlin()

    return {
      note: backOfficeNote(ctx),
      upcoming: listEvents({ from: today }),
      past: listEvents({ before: today, newestFirst: true, limit: 50 }),
    }
  },

  view: ({ note, upcoming, past }) => (
    <AdminLayout title="Termine" current="termine" note={note}>
      <div class="flex flex-wrap items-end justify-between gap-4">
        <h1 class="text-sub text-fg">Termine</h1>
        <a href="/admin/termine/neu" class={cx(button({ size: 'sm' }), 'max-sm:w-full')}>
          Neuen Termin anlegen
        </a>
      </div>

      <h2 class="mt-8 font-sans text-base font-bold text-fg-muted">Kommende</h2>
      {upcoming.length > 0 ? (
        <ul role="list" class="mt-2 border-t-2 border-line-bold">
          {upcoming.map((event) => (
            <EventRow event={event} />
          ))}
        </ul>
      ) : (
        <p class="mt-2 border-t-2 border-line-bold pt-4 text-md text-fg-soft">Kein Termin geplant.</p>
      )}

      {past.length > 0 && (
        <>
          <h2 class="mt-group font-sans text-base font-bold text-fg-muted">Vergangene</h2>
          <ul role="list" class="mt-2 border-t-2 border-line-bold">
            {past.map((event) => (
              <EventRow event={event} />
            ))}
          </ul>
        </>
      )}
    </AdminLayout>
  ),
})

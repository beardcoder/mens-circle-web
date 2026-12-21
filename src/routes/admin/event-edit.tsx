/** `/admin/termine/:id/bearbeiten`: an evening's details, and deleting it. */
import { Hono } from 'hono'

import type { AppEnv } from '@lib/page'
import { formatDateLong } from '@lib/time'
import { button, cx } from '@lib/ui'
import { backOfficeNote } from '@server/back-office'
import { findEvent } from '@server/db/queries'

import Action from '@components/admin/Action'
import EventForm from '@components/admin/EventForm'

import { eventFormValues } from '../../actions/events'

export default new Hono<AppEnv>().get('/:id/bearbeiten', (c) => {
  const event = findEvent(c.req.param('id'))

  if (!event) return c.redirect('/admin/termine')

  return c.render(
    <>
      <h1 class="text-sub text-fg">Termin bearbeiten</h1>
      <div class="mt-8">
        <EventForm action="/admin/api/termin/speichern" id={event.id} values={eventFormValues(event)} submit="Speichern" />
      </div>

      <details class="mt-group max-w-form border-t-2 border-line-bold pt-4">
        <summary class="min-h-11 text-base font-bold text-danger">Termin löschen …</summary>
        <div class="mt-3 grid gap-4">
          <p class="text-md text-fg-soft">
            Der Termin verschwindet mit {event.seats_taken === 1 ? 'seiner einen Anmeldung' : `seinen ${event.seats_taken} Anmeldungen`} und allen Nachrichten.
            Das lässt sich nicht zurückholen. Niemand wird benachrichtigt.
          </p>
          <Action
            action="/admin/api/termin/loeschen"
            name="event-remove"
            record={event.id}
            label="Endgültig löschen"
            look={cx(button({ variant: 'secondary', size: 'sm' }), 'sm:w-fit')}
          />
        </div>
      </details>
    </>,
    {
      title: 'Termin bearbeiten',
      current: 'termine',
      back: { href: `/admin/termine/${event.id}`, label: formatDateLong(event.event_date) },
      note: backOfficeNote(c),
    },
  )
})

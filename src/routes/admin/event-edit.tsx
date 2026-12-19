/** `/admin/termine/:id/bearbeiten`: an evening's details, and deleting it. */
import { findEvent } from '@features/events/server'
import { eventFormValues } from '@features/events/validation'
import { formAction } from '@lib/form-action'
import { cx } from '@lib/jsx'
import { formatDateLong } from '@lib/time'
import { button } from '@lib/ui'
import { backOfficeNote, formState } from '@server/back-office'

import EventForm from '@components/admin/EventForm'
import AdminLayout from '@layouts/AdminLayout'

import { page, redirect } from '../../http/route'

export default page({
  actions: ['event.update', 'event.remove', 'session.signOut'],

  load(ctx) {
    const event = findEvent(ctx.params.id ?? '')

    if (!event) return redirect('/admin/termine')

    /** Only a refusal renders here after a POST (a saved evening redirects to its page). */
    const { values, errors } = formState(ctx.form, 'event.update', () => eventFormValues(event))

    return { note: backOfficeNote(ctx), event, values, errors }
  },

  view: ({ note, event, values, errors }) => (
    <AdminLayout title="Termin bearbeiten" current="termine" back={{ href: `/admin/termine/${event.id}`, label: formatDateLong(event.event_date) }} note={note}>
      <h1 class="text-sub text-fg">Termin bearbeiten</h1>
      <div class="mt-8">
        <EventForm action={formAction('event.update')} id={event.id} values={values} errors={errors} submit="Speichern" />
      </div>

      <details class="mt-group max-w-form border-t-2 border-line-bold pt-4">
        <summary class="min-h-11 text-base font-bold text-danger">Termin löschen …</summary>
        <form method="post" action={formAction('event.remove')} class="mt-3 grid gap-4">
          <input type="hidden" name="id" value={event.id} />
          <p class="text-md text-fg-soft">
            Der Termin verschwindet mit {event.seats_taken === 1 ? 'seiner einen Anmeldung' : `seinen ${event.seats_taken} Anmeldungen`} und allen Nachrichten.
            Das lässt sich nicht zurückholen. Niemand wird benachrichtigt.
          </p>
          <button type="submit" class={cx(button({ variant: 'secondary', size: 'sm' }), 'sm:w-fit')}>
            Endgültig löschen
          </button>
        </form>
      </details>
    </AdminLayout>
  ),
})

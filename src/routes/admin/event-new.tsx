/** `/admin/termine/neu`: a new evening, prefilled from the latest one or a copied one (`?von=<id>`); it starts as a draft. */
import type { EventRecord } from '@lib/event'
import { formAction } from '@lib/form-action'
import { addDays, todayBerlin } from '@lib/time'
import { backOfficeNote, formState } from '@server/back-office'
import { findEvent, listEvents } from '@server/db/queries'

import EventForm from '@components/admin/EventForm'
import AdminLayout from '@layouts/AdminLayout'

import { eventFormValues } from '../../actions/events'
import { page } from '../../http/route'

/** The first day after `after` that falls on the weekday of `like`. */
const nextSameWeekday = (like: string, after: string): string => {
  const weekday = (day: string) => new Date(`${day}T12:00:00Z`).getUTCDay()
  let day = addDays(after, 1)

  while (weekday(day) !== weekday(like)) day = addDays(day, 1)

  return day
}

/**
 * A new evening, filled in from a template (`from`, or the latest evening): same
 * title, hours, place and seats, on the template's weekday about two weeks after
 * the latest evening (or after today, once that is over). A draft until the host publishes it.
 */
export const suggestEvent = (from: EventRecord | null, today = todayBerlin()): Record<string, string> => {
  const [latest] = listEvents({ newestFirst: true, limit: 1 })
  const template = from ?? latest

  if (!template) {
    return { title: 'Männerkreis', event_date: '', start_time: '19:00', end_time: '21:30', max_participants: '8', city: 'Straubing', is_published: '' }
  }

  const base = latest && latest.event_date > today ? latest.event_date : today

  return { ...eventFormValues(template), event_date: nextSameWeekday(template.event_date, addDays(base, 11)), is_published: '' }
}

export default page({
  actions: ['event.create', 'session.signOut'],

  view(ctx) {
    /** `?von=<id>` copies that evening; without it the latest one is the template. */
    const template = findEvent(ctx.url.searchParams.get('von') ?? '')
    /** Only a refusal renders here after a POST (a created evening redirects to its page). */
    const refused = ctx.form?.action === 'event.create' && !ctx.form.ok
    const { values, errors } = formState(ctx.form, 'event.create', () => suggestEvent(template))
    const prefilled = !refused && Boolean(values.title)

    return (
      <AdminLayout title="Neuer Termin" current="termine" back={{ href: '/admin/termine', label: 'Termine' }} note={backOfficeNote(ctx)}>
        <h1 class="text-sub text-fg">Neuer Termin</h1>
        {prefilled && (
          <p class="mt-3 max-w-measure text-md text-fg-soft">
            Vorausgefüllt mit den Angaben {template ? 'des kopierten' : 'des letzten'} Abends. Prüfe den Tag.
          </p>
        )}
        <div class="mt-8">
          <EventForm action={formAction('event.create')} values={values} errors={errors} submit="Termin anlegen" />
        </div>
      </AdminLayout>
    )
  },
})

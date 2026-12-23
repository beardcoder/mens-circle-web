/** `/admin/termine/neu`: a new evening, prefilled from the latest one or a copied one (`?von=<id>`); it starts as a draft. */
import type { EventRecord } from '@lib/event'
import type { Loaded, PageContext } from '@lib/page'
import { addDays, todayBerlin } from '@lib/time'
import { findEvent, listEvents } from '@server/db/queries'

import EventForm from '@components/admin/EventForm'

import { eventFormValues } from '@actions/events'
import type { AdminPageProps } from '@layouts/AdminLayout'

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

export const load = (c: PageContext) => {
  return { template: findEvent(c.req.query('von') ?? '') }
}

export const metadata: AdminPageProps = { title: 'Neuer Termin', current: 'termine', back: { href: '/admin/termine', label: 'Termine' } }

export default function NewEvent({ template }: Loaded<typeof load>) {
  const values = suggestEvent(template)
  const prefilled = Boolean(values.title)

  return (
    <>
      <h1 class="text-sub text-fg">Neuer Termin</h1>
      {prefilled && (
        <p class="mt-3 max-w-measure text-md text-fg-soft">Vorausgefüllt mit den Angaben {template ? 'des kopierten' : 'des letzten'} Abends. Prüfe den Tag.</p>
      )}
      <div class="mt-8">
        <EventForm action="/admin/api/termin/anlegen" values={values} submit="Termin anlegen" />
      </div>
    </>
  )
}

/**
 * What the admin sees of the registrations, as EmDash Block Kit (the plugin's
 * admin page, its dashboard widget and the panel under an event): who is signed up
 * for which evening. `registrations.event` holds only the event's id, which
 * EmDash's own list shows as such; these views put the evening's date beside the
 * names. Read-only; written against `Store` so tests pass a fake.
 */
import { holdsASeat } from '../shared/event-entry'
import { formatDateLong, formatTimeRange, todayBerlin } from '../shared/time'
import { eventOf, type Item, listAll, type Store } from './registration-tasks'

type Block = Record<string, unknown>

const COLUMNS = [
  { key: 'name', label: 'Name' },
  { key: 'email', label: 'E-Mail' },
  { key: 'phone', label: 'Telefon' },
  { key: 'state', label: 'Status', format: 'badge' },
]

const row = (item: Item): Record<string, string> => ({
  name: [item.data.first_name, item.data.last_name].filter(Boolean).join(' '),
  email: String(item.data.email ?? ''),
  phone: String(item.data.phone ?? ''),
  state: holdsASeat(item.data) ? 'Angemeldet' : 'Abgesagt',
})

/** Seat holders first, then the cancelled ones, each by name. */
const ordered = (items: Item[]): Item[] =>
  items.toSorted((a, b) => Number(holdsASeat(b.data)) - Number(holdsASeat(a.data)) || row(a).name.localeCompare(row(b).name, 'de'))

const table = (items: Item[], id: string): Block => ({
  type: 'table',
  block_id: id,
  columns: COLUMNS,
  rows: ordered(items).map(row),
  page_action_id: `${id}-more`,
  empty_text: 'Noch keine Anmeldungen.',
})

const heading = (event: Item, taken: number): { title: string; seats: string } => {
  const ev = eventOf(event, taken)

  return {
    title: [formatDateLong(ev.event_date), formatTimeRange(ev.start_time, ev.end_time), ev.title].filter(Boolean).join(' · '),
    seats: `${taken} von ${ev.max_participants} Plätzen belegt`,
  }
}

/** The panel under an event in the editor: its registrations. */
export const eventPanel = async (store: Store, eventId: string): Promise<Block[]> => {
  const event = await store.content.get('events', eventId)
  const items = await listAll(store, 'registrations', { fieldFilters: { event: eventId } })
  const taken = items.filter((item) => holdsASeat(item.data)).length
  const cancelled = items.length - taken

  return [
    {
      type: 'stats',
      items: [
        { label: 'Belegt', value: event ? `${taken} / ${eventOf(event, taken).max_participants}` : taken },
        { label: 'Abgesagt', value: cancelled },
      ],
    },
    table(items, 'event-registrations'),
  ]
}

/** The admin page: every evening that has registrations, newest first, with who is signed up. */
export const overviewPage = async (store: Store): Promise<Block[]> => {
  const byEvent = new Map<string, Item[]>()

  for (const item of await listAll(store, 'registrations', {})) {
    const id = String(item.data.event ?? '')

    byEvent.set(id, [...(byEvent.get(id) ?? []), item])
  }

  const events = (await Promise.all([...byEvent.keys()].map((id) => store.content.get('events', id))))
    .filter((event): event is Item => event !== null)
    .toSorted((a, b) => String(b.data.starts_at ?? '').localeCompare(String(a.data.starts_at ?? '')))

  if (events.length === 0) {
    return [{ type: 'empty', title: 'Noch keine Anmeldungen', description: 'Sobald sich jemand für einen Abend anmeldet, steht er hier.' }]
  }

  return events.flatMap((event, i) => {
    const items = byEvent.get(event.id) ?? []
    const { title, seats } = heading(event, items.filter((item) => holdsASeat(item.data)).length)

    return [...(i > 0 ? [{ type: 'divider' }] : []), { type: 'header', text: title }, { type: 'context', text: seats }, table(items, `event-${event.id}`)]
  })
}

/** The dashboard widget: the next evening and how full it is. */
export const nextEventWidget = async (store: Store, now: Date = new Date()): Promise<Block[]> => {
  const [next] = (await listAll(store, 'events', { status: 'published', fieldFilters: { starts_at: { gte: `${todayBerlin(now)}T00:00:00.000Z` } } })).toSorted(
    (a, b) => String(a.data.starts_at ?? '').localeCompare(String(b.data.starts_at ?? '')),
  )

  if (!next) return [{ type: 'context', text: 'Gerade ist kein Abend geplant.' }]

  const items = await listAll(store, 'registrations', { fieldFilters: { event: next.id } })
  const taken = items.filter((item) => holdsASeat(item.data)).length
  const { title, seats } = heading(next, taken)

  return [
    { type: 'section', text: title },
    { type: 'context', text: seats },
    ...(taken > 0
      ? [
          {
            type: 'fields',
            fields: ordered(items)
              .filter((item) => holdsASeat(item.data))
              .map((item) => ({ label: row(item).name, value: row(item).email })),
          },
        ]
      : []),
  ]
}

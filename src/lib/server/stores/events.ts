/** The evenings, each with the seats its registrations hold, counted in the same query. */
import { and, asc, desc, eq, getTableColumns, gte, isNull, lt } from 'drizzle-orm'

import { type EventRecord, eventFromRow } from '../../shared/event-row'
import { db } from '../db'
import { events, registrations } from '../schema'
import { holdsASeat } from './conditions'
import { participantStore } from './participants'

/** What the host edits of an event. */
export type EventInput = Required<Omit<typeof events.$inferInsert, 'id' | 'slug' | 'deleted' | 'created_at' | 'updated_at'>>

export interface EventFilter {
  /** Day, inclusive. */
  from?: string
  /** Day, exclusive. */
  before?: string
  published?: boolean
  newestFirst?: boolean
  limit?: number
}

const select = () =>
  db()
    .select({ ...getTableColumns(events), seats_taken: db().$count(registrations, and(eq(registrations.event_id, events.id), holdsASeat)) })
    .from(events)

const slugify = (value: string): string =>
  value
    .toLowerCase()
    .replace(/ä/g, 'ae')
    .replace(/ö/g, 'oe')
    .replace(/ü/g, 'ue')
    .replace(/ß/g, 'ss')
    .normalize('NFKD')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')

/** "maennerkreis-2026-11-12", with a counter when that is taken (by any row, deleted ones included). */
const freeSlug = (title: string, day: string): string => {
  const base = `${slugify(title) || 'termin'}-${day}`
  const taken = (slug: string) => !!db().select({ id: events.id }).from(events).where(eq(events.slug, slug)).get()
  let slug = base

  for (let n = 2; taken(slug); n++) slug = `${base}-${n}`

  return slug
}

export const eventStore = {
  byId(id: string): EventRecord | null {
    const row = select()
      .where(and(isNull(events.deleted), eq(events.id, id)))
      .get()

    return row ? eventFromRow(row) : null
  },

  bySlug(slug: string): EventRecord | null {
    const row = select()
      .where(and(isNull(events.deleted), eq(events.slug, slug)))
      .get()

    return row ? eventFromRow(row) : null
  },

  /** Soonest first unless `newestFirst`. */
  list(filter: EventFilter = {}): EventRecord[] {
    return select()
      .where(
        and(
          isNull(events.deleted),
          filter.from ? gte(events.event_date, filter.from) : undefined,
          filter.before ? lt(events.event_date, filter.before) : undefined,
          filter.published === undefined ? undefined : eq(events.is_published, filter.published),
        ),
      )
      .orderBy(filter.newestFirst ? desc(events.event_date) : asc(events.event_date), asc(events.start_time))
      .limit(filter.limit ?? 500)
      .all()
      .map((row) => eventFromRow(row))
  },

  /** A new event; its address (slug) is set once and never changes, so links in mails keep working. */
  create(input: EventInput): EventRecord {
    const { id } = db()
      .insert(events)
      .values({ ...input, slug: freeSlug(input.title, input.event_date) })
      .returning({ id: events.id })
      .get()

    return eventStore.byId(id)!
  },

  update(id: string, input: EventInput): void {
    db().update(events).set(input).where(eq(events.id, id)).run()
  },

  setPublished(id: string, published: boolean): void {
    db().update(events).set({ is_published: published }).where(eq(events.id, id)).run()
  },

  /** Removes the event for good, with its registrations and messages. */
  remove(id: string): void {
    db().delete(events).where(eq(events.id, id)).run()
    participantStore.removeUnlisted()
  },
}

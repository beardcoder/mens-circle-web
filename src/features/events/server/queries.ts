/** Reads of the evenings, each with the seats its registrations hold, counted in the same query. Admin and public pages share them. */
import { and, asc, desc, eq, getTableColumns, gte, isNull, lt } from 'drizzle-orm'

import { type EventRecord, eventFromRow } from '@features/events/event'
import { seatHeld } from '@features/registrations/server/queries'
import { db } from '@server/db/client'
import { events, registrations } from '@server/db/schema'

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
    .select({ ...getTableColumns(events), seats_taken: db().$count(registrations, and(eq(registrations.event_id, events.id), seatHeld)) })
    .from(events)

export const findEvent = (id: string): EventRecord | null => {
  const row = select()
    .where(and(isNull(events.deleted), eq(events.id, id)))
    .get()

  return row ? eventFromRow(row) : null
}

/** A published evening by its address; drafts are not found. */
export const findPublishedEvent = (slug: string): EventRecord | null => {
  const row = select()
    .where(and(isNull(events.deleted), eq(events.slug, slug), eq(events.is_published, true)))
    .get()

  return row ? eventFromRow(row) : null
}

/** Soonest first unless `newestFirst`. */
export const listEvents = (filter: EventFilter = {}): EventRecord[] =>
  select()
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

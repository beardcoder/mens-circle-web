/* eslint-disable no-console */
/**
 * The evenings: reads (each with the seats its registrations hold, counted in the same
 * query; admin and public pages share them), the public reads, and the host's writes.
 */
import { and, asc, desc, eq, getTableColumns, gte, isNull, lt, type SQL } from 'drizzle-orm'

import { type EventRecord, eventFromRow, type PublicEvents, toPublicEvents } from '@features/events/event'
import { eventFormValues, type EventInput } from '@features/events/validation'
import { deleteUnlistedParticipants } from '@features/participants/server'
import { addDays, todayBerlin } from '@lib/time'
import { db } from '@server/db/client'
import { events, registrations, seatHeld } from '@server/db/schema'

interface EventFilter {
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

const findOne = (where: SQL | undefined): EventRecord | null => {
  const row = select()
    .where(and(isNull(events.deleted), where))
    .get()

  return row ? eventFromRow(row) : null
}

export const findEvent = (id: string): EventRecord | null => findOne(eq(events.id, id))

/** A published evening by its address; drafts are not found. */
export const findPublishedEvent = (slug: string): EventRecord | null => findOne(and(eq(events.slug, slug), eq(events.is_published, true)))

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
    .map(eventFromRow)

/*
 * What the public routes read of the evenings. A failed read is `unavailable` (the
 * route answers 503 and caches nothing), never "no date planned" or "not found".
 */

/** Every upcoming published evening, soonest first, for home and /event; null when they cannot be read. */
export const readSchedule = (limit = 12): PublicEvents | null => {
  try {
    return toPublicEvents(listEvents({ from: todayBerlin(), published: true, limit }))
  } catch (err) {
    console.error('[events] upcoming events failed', String(err))

    return null
  }
}

/** One published evening by its address. */
export const readPublishedEvent = (slug: string): { status: 'ok'; event: EventRecord } | { status: 'not-found' | 'unavailable'; event: null } => {
  try {
    const event = findPublishedEvent(slug)

    return event ? { status: 'ok', event } : { status: 'not-found', event: null }
  } catch (err) {
    console.error('[events] event failed', String(err))

    return { status: 'unavailable', event: null }
  }
}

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

/** Returns the new evening's id. Its address (slug) is set once here and never changes, so links in mails keep working. */
export const createEvent = (input: EventInput): string =>
  db()
    .insert(events)
    .values({ ...input, slug: freeSlug(input.title, input.event_date) })
    .returning({ id: events.id })
    .get().id

export const updateEvent = (id: string, input: EventInput): void => {
  db().update(events).set(input).where(eq(events.id, id)).run()
}

/** An evening goes public, or back to a draft nobody but the host sees. */
export const setEventPublished = (id: string, is_published: boolean): void => {
  db().update(events).set({ is_published }).where(eq(events.id, id)).run()
}

/** Deleting an evening for good: its registrations and messages cascade, and people on no other list go too. Nobody is told. */
export const deleteEvent = (id: string): void => {
  db().delete(events).where(eq(events.id, id)).run()
  deleteUnlistedParticipants()
}

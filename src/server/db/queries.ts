/* eslint-disable no-console */
/**
 * The reads several pages, actions and the scheduler share: the evenings (each with
 * the seats its registrations hold, counted in the same query), their lists, and the
 * clean-up after registrations go. A read only one page needs sits in that page.
 */
import { and, asc, desc, eq, getTableColumns, gte, lt, notInArray, type SQL } from 'drizzle-orm'

import { type EventRecord, eventFromRow, type PublicEvents, toPublicEvent } from '@lib/event'
import type { RegistrationRecord } from '@lib/registration'
import { todayBerlin } from '@lib/time'

import { db } from './client'
import { byName, events, participants, registrations, seatHeld } from './schema'

/* ── Evenings ──────────────────────────────────────────────────────────────── */

const selectEvents = () =>
  db()
    .select({ ...getTableColumns(events), seats_taken: db().$count(registrations, and(eq(registrations.event_id, events.id), seatHeld)) })
    .from(events)

const findOneEvent = (where: SQL | undefined): EventRecord | null => {
  const row = selectEvents().where(where).get()

  return row ? eventFromRow(row) : null
}

export const findEvent = (id: string): EventRecord | null => findOneEvent(eq(events.id, id))

export interface EventFilter {
  /** Day, inclusive. */
  from?: string
  /** Day, exclusive. */
  before?: string
  published?: boolean
  newestFirst?: boolean
  limit?: number
}

/** Soonest first unless `newestFirst`. */
export const listEvents = (filter: EventFilter = {}): EventRecord[] =>
  selectEvents()
    .where(
      and(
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
 * What the public pages read of the evenings. A failed read is `unavailable` (the page
 * answers 503 and caches nothing), never "no date planned" or "not found".
 */

/** Every upcoming published evening, soonest first, for home and /event; null when they cannot be read. */
export const readSchedule = (limit = 12): PublicEvents | null => {
  try {
    return { events: listEvents({ from: todayBerlin(), published: true, limit }).map(toPublicEvent) }
  } catch (err) {
    console.error('[events] upcoming events failed', String(err))

    return null
  }
}

/** One published evening by its address; drafts are not found. */
export const readPublishedEvent = (slug: string): { status: 'ok'; event: EventRecord } | { status: 'not-found' | 'unavailable'; event: null } => {
  try {
    const event = findOneEvent(and(eq(events.slug, slug), eq(events.is_published, true)))

    return event ? { status: 'ok', event } : { status: 'not-found', event: null }
  } catch (err) {
    console.error('[events] event failed', String(err))

    return { status: 'unavailable', event: null }
  }
}

/* ── Registrations ─────────────────────────────────────────────────────────── */

/** A registration with the person behind it. */
export const registrationColumns = {
  id: registrations.id,
  event_id: registrations.event_id,
  participant_id: registrations.participant_id,
  status: registrations.status,
  note: registrations.note,
  registered_at: registrations.registered_at,
  cancelled_at: registrations.cancelled_at,
  confirmation_sent_at: registrations.confirmation_sent_at,
  reminder_sent_at: registrations.reminder_sent_at,
  created_at: registrations.created_at,
  first_name: participants.first_name,
  last_name: participants.last_name,
  email: participants.email,
  phone: participants.phone,
}

const selectRegistrations = () =>
  db().select(registrationColumns).from(registrations).innerJoin(participants, eq(participants.id, registrations.participant_id))

export const findRegistration = (id: string): RegistrationRecord | null => selectRegistrations().where(eq(registrations.id, id)).get() ?? null

/** Everyone on an evening's list: seats first, then by name. */
export const listRegistrations = (eventId: string): RegistrationRecord[] =>
  selectRegistrations()
    .where(eq(registrations.event_id, eventId))
    .orderBy(desc(eq(registrations.status, 'registered')), byName(participants.first_name), byName(participants.last_name))
    .all()

/** Everyone who holds a seat on an evening, by name. */
export const listSeatedRegistrations = (eventId: string): RegistrationRecord[] =>
  selectRegistrations()
    .where(and(seatHeld, eq(registrations.event_id, eventId)))
    .orderBy(byName(participants.first_name), byName(participants.last_name))
    .all()

/** A person nobody is registered as any more holds no data here; runs after every deletion of registrations. */
export const deleteUnlistedParticipants = (): void => {
  db()
    .delete(participants)
    .where(notInArray(participants.id, db().select({ id: registrations.participant_id }).from(registrations)))
    .run()
}

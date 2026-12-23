/* eslint-disable no-console */
import { and, asc, desc, eq, getTableColumns, gte, lt, notInArray, type SQL } from 'drizzle-orm'

import { type EventRecord, eventFromRow, type PublicEvent, toPublicEvent } from '@lib/event'
import type { RegistrationRecord } from '@lib/registration'
import { todayBerlin } from '@lib/time'

import { db } from './client'
import { byName, events, participants, registrations, seatHeld } from './schema'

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
  from?: string
  before?: string
  published?: boolean
  newestFirst?: boolean
  limit?: number
}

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

export const readSchedule = (limit = 12): PublicEvent[] | null => {
  try {
    return listEvents({ from: todayBerlin(), published: true, limit }).map(toPublicEvent)
  } catch (err) {
    console.error('[events] upcoming events failed', String(err))

    return null
  }
}

export const readPublishedEvent = (slug: string): { status: 'ok'; event: EventRecord } | { status: 'not-found' | 'unavailable'; event: null } => {
  try {
    const event = findOneEvent(and(eq(events.slug, slug), eq(events.is_published, true)))

    return event ? { status: 'ok', event } : { status: 'not-found', event: null }
  } catch (err) {
    console.error('[events] event failed', String(err))

    return { status: 'unavailable', event: null }
  }
}

export const registrationColumns = {
  ...getTableColumns(registrations),
  first_name: participants.first_name,
  last_name: participants.last_name,
  email: participants.email,
  phone: participants.phone,
}

const selectRegistrations = () =>
  db().select(registrationColumns).from(registrations).innerJoin(participants, eq(participants.id, registrations.participant_id))

export const findRegistration = (id: string): RegistrationRecord | null => selectRegistrations().where(eq(registrations.id, id)).get() ?? null

export const listRegistrations = (eventId: string): RegistrationRecord[] =>
  selectRegistrations()
    .where(eq(registrations.event_id, eventId))
    .orderBy(desc(eq(registrations.status, 'registered')), byName(participants.first_name), byName(participants.last_name))
    .all()

export const listSeatedRegistrations = (eventId: string): RegistrationRecord[] =>
  selectRegistrations()
    .where(and(seatHeld, eq(registrations.event_id, eventId)))
    .orderBy(byName(participants.first_name), byName(participants.last_name))
    .all()

export const deleteUnlistedParticipants = (): void => {
  db()
    .delete(participants)
    .where(notInArray(participants.id, db().select({ id: registrations.participant_id }).from(registrations)))
    .run()
}

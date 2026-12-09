/** Reads of an evening's list: one row per person and evening, with the person behind it. */
import { and, desc, eq, getTableColumns, inArray, isNull, type SQL, sql } from 'drizzle-orm'
import type { SQLiteColumn } from 'drizzle-orm/sqlite-core'

import { type EventRecord, eventFromRow } from '@features/events/event'
import { type RegistrationRecord, SEAT_STATUSES } from '@features/registrations/registration'
import { db } from '@server/db/client'
import { events, participants, registrations } from '@server/db/schema'

/** A registration that still holds its seat, in SQL (`holdsASeat()` in `registration.ts`); the seat counts of events and people use it too. */
export const seatHeld = and(isNull(registrations.deleted), inArray(registrations.status, SEAT_STATUSES))

/** Names sort as people read them, not by code point. */
export const byName = (column: SQLiteColumn): SQL => sql`${column} collate nocase`

const visible = isNull(registrations.deleted)

const columns = {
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

const select = () => db().select(columns).from(registrations).innerJoin(participants, eq(participants.id, registrations.participant_id))

export const findRegistration = (id: string): RegistrationRecord | null =>
  select()
    .where(and(visible, eq(registrations.id, id)))
    .get() ?? null

/** Everyone on an evening's list: seats first, then by name. */
export const listRegistrations = (eventId: string): RegistrationRecord[] =>
  select()
    .where(and(visible, eq(registrations.event_id, eventId)))
    .orderBy(desc(inArray(registrations.status, SEAT_STATUSES)), byName(participants.first_name), byName(participants.last_name))
    .all()

/** Everyone who holds a seat on an evening, by name. */
export const listSeatedRegistrations = (eventId: string): RegistrationRecord[] =>
  select()
    .where(and(seatHeld, eq(registrations.event_id, eventId)))
    .orderBy(byName(participants.first_name), byName(participants.last_name))
    .all()

/** A person's registrations with their evenings, newest evening first (seat counts are not read here). */
export const listRegistrationsOfParticipant = (participantId: string): Array<{ registration: RegistrationRecord; event: EventRecord }> =>
  db()
    .select({ registration: columns, event: getTableColumns(events) })
    .from(registrations)
    .innerJoin(participants, eq(participants.id, registrations.participant_id))
    .innerJoin(events, and(eq(events.id, registrations.event_id), isNull(events.deleted)))
    .where(and(visible, eq(registrations.participant_id, participantId)))
    .orderBy(desc(events.event_date))
    .all()
    .map(({ registration, event }) => ({ registration, event: eventFromRow(event) }))

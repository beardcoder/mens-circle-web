/** The people behind the registrations: one row per address, with the evenings they held a seat on. */
import { and, count, eq, isNull, like, max, or, sql } from 'drizzle-orm'

import { byName, seatHeld } from '@features/registrations/server/queries'
import { db } from '@server/db/client'
import { events, participants, registrations } from '@server/db/schema'

export interface ParticipantRecord {
  id: string
  first_name: string
  last_name: string
  email: string
  phone: string
  created_at: string
  /** Evenings with a seat, among those still stored. */
  evenings: number
  /** The day of the latest evening with a seat, or null. */
  last_day: string | null
}

const select = () =>
  db()
    .select({
      id: participants.id,
      first_name: participants.first_name,
      last_name: participants.last_name,
      email: participants.email,
      phone: participants.phone,
      created_at: participants.created_at,
      evenings: count(events.id),
      last_day: max(sql<string>`substr(${events.event_date}, 1, 10)`),
    })
    .from(participants)
    .leftJoin(registrations, and(eq(registrations.participant_id, participants.id), seatHeld))
    .leftJoin(events, and(eq(events.id, registrations.event_id), isNull(events.deleted)))
    .groupBy(participants.id)

/** Everyone, by name; `search` matches name, address or phone. */
export const listParticipants = (search = ''): ParticipantRecord[] => {
  const term = `%${search.trim().replace(/[%_]/g, '')}%`

  return select()
    .where(or(like(sql`${participants.first_name} || ' ' || ${participants.last_name}`, term), like(participants.email, term), like(participants.phone, term)))
    .orderBy(byName(participants.first_name), byName(participants.last_name))
    .all()
}

export const findParticipant = (id: string): ParticipantRecord | null => select().where(eq(participants.id, id)).get() ?? null

/** The people behind the registrations: one row per address. */
import { and, count, eq, getTableColumns, isNull, like, max, ne, notInArray, or, sql } from 'drizzle-orm'

import type { ParticipantRecord, Person } from '../../shared/records'
import { db } from '../db'
import { events, participants, registrations } from '../schema'
import { byName, holdsASeat } from './conditions'

/** People with the evenings they held a seat on (among the stored ones) and the latest of them. */
const select = () =>
  db()
    .select({
      ...getTableColumns(participants),
      evenings: count(events.id),
      last_day: max(sql<string>`substr(${events.event_date}, 1, 10)`),
    })
    .from(participants)
    .leftJoin(registrations, and(eq(registrations.participant_id, participants.id), holdsASeat))
    .leftJoin(events, and(eq(events.id, registrations.event_id), isNull(events.deleted)))
    .groupBy(participants.id)

export const participantStore = {
  /** Everyone, by name; `search` matches name, address or phone. */
  list(search = ''): ParticipantRecord[] {
    const term = `%${search.trim().replace(/[%_]/g, '')}%`

    return select()
      .where(
        or(like(sql`${participants.first_name} || ' ' || ${participants.last_name}`, term), like(participants.email, term), like(participants.phone, term)),
      )
      .orderBy(byName(participants.first_name), byName(participants.last_name))
      .all()
  },

  byId(id: string): ParticipantRecord | null {
    return select().where(eq(participants.id, id)).get() ?? null
  },

  /** False when the address already belongs to someone else. */
  update(id: string, person: Person): boolean {
    const taken = db()
      .select({ id: participants.id })
      .from(participants)
      .where(and(eq(participants.email, person.email), ne(participants.id, id)))
      .get()

    if (taken) return false

    db()
      .update(participants)
      .set({ first_name: person.firstName, last_name: person.lastName, email: person.email, phone: person.phone })
      .where(eq(participants.id, id))
      .run()

    return true
  },

  /** Removes a person and every registration of theirs. */
  remove(id: string): void {
    db().delete(participants).where(eq(participants.id, id)).run()
  },

  /** A person nobody is registered as any more holds no data here. */
  removeUnlisted(): void {
    db()
      .delete(participants)
      .where(notInArray(participants.id, db().select({ id: registrations.participant_id }).from(registrations)))
      .run()
  },
}

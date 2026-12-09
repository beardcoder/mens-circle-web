/* eslint-disable no-console */
/**
 * Data minimisation: `RETENTION_DAYS` after an event's day its registrations are
 * deleted, and with them every person who is on no other list. Voices carry no
 * address at all. The scheduler runs it once a Berlin day.
 */
import { inArray, lt, sql } from 'drizzle-orm'

import { deleteUnlistedParticipants } from '@features/participants/server/delete-participant'
import { addDays, todayBerlin } from '@lib/time'
import { config } from '@server/config'
import { db } from '@server/db/client'
import { events, registrations } from '@server/db/schema'

/** Returns how many registrations went. */
export function deleteOldRegistrations(now: Date = new Date(), days = config.RETENTION_DAYS): number {
  const day = addDays(todayBerlin(now), -days)
  const before = db()
    .select({ id: events.id })
    .from(events)
    .where(lt(sql`substr(${events.event_date}, 1, 10)`, day))
  const removed = db().delete(registrations).where(inArray(registrations.event_id, before)).returning({ id: registrations.id }).all().length

  deleteUnlistedParticipants()
  console.info('[retention]', JSON.stringify({ registrations: removed }))

  return removed
}

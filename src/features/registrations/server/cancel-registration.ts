/** Freeing a seat: by the participant's signed link, or by the host (who can also take it back). */
import { eq, sql } from 'drizzle-orm'

import { type EventRecord } from '@features/events/event'
import { findEvent } from '@features/events/server/queries'
import { holdsASeat } from '@features/registrations/registration'
import { db } from '@server/db/client'
import { nowIso, registrations } from '@server/db/schema'

import { readCancelToken } from './cancel-link'
import { findRegistration } from './queries'

/** Frees the seat; the row stays (cancelled). */
export const cancelRegistration = (id: string): void => {
  db().update(registrations).set({ status: 'cancelled', cancelled_at: nowIso() }).where(eq(registrations.id, id)).run()
}

/** Seats the person again (the host may overbook). */
export const restoreRegistration = (id: string): void => {
  db()
    .update(registrations)
    .set({ status: 'registered', cancelled_at: null, registered_at: sql`coalesce(${registrations.registered_at}, ${nowIso()})` })
    .where(eq(registrations.id, id))
    .run()
}

/** What a cancel link names, for the cancel page: null when the token, the registration or its evening is gone. */
export const findCancellation = async (token: string): Promise<{ firstName: string; cancelled: boolean; event: EventRecord } | null> => {
  const id = await readCancelToken(token)
  const registration = id ? findRegistration(id) : null
  const event = registration ? findEvent(registration.event_id) : null

  return registration && event ? { firstName: registration.first_name, cancelled: !holdsASeat(registration.status), event } : null
}

/** The signed link from a participant mail: frees the seat once. */
export const cancelByLink = async (token: string): Promise<'cancelled' | 'already' | 'invalid'> => {
  const id = await readCancelToken(token)
  const registration = id ? findRegistration(id) : null

  if (!registration) return 'invalid'

  if (!holdsASeat(registration.status)) return 'already'

  cancelRegistration(registration.id)

  return 'cancelled'
}

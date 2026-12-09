/** The host's other work on a registration: a private note, or deleting it for good. */
import { eq } from 'drizzle-orm'

import { deleteUnlistedParticipants } from '@features/participants/server/delete-participant'
import { db } from '@server/db/client'
import { registrations } from '@server/db/schema'

export const noteRegistration = (id: string, note: string): void => {
  db().update(registrations).set({ note }).where(eq(registrations.id, id)).run()
}

/** Gone for good; a person on no other list goes with it. */
export const deleteRegistration = (id: string): void => {
  db().delete(registrations).where(eq(registrations.id, id)).run()
  deleteUnlistedParticipants()
}

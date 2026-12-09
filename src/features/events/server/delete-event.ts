/** Deleting an evening for good: its registrations and messages cascade, and people on no other list go too. Nobody is told. */
import { eq } from 'drizzle-orm'

import { deleteUnlistedParticipants } from '@features/participants/server/delete-participant'
import { db } from '@server/db/client'
import { events } from '@server/db/schema'

export const deleteEvent = (id: string): void => {
  db().delete(events).where(eq(events.id, id)).run()
  deleteUnlistedParticipants()
}

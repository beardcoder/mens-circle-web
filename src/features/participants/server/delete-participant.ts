/** Deleting people: one by hand, or everyone who is on no list any more. */
import { eq, notInArray } from 'drizzle-orm'

import { db } from '@server/db/client'
import { participants, registrations } from '@server/db/schema'

/** A person and every registration of theirs (the foreign key cascades). */
export const deleteParticipant = (id: string): void => {
  db().delete(participants).where(eq(participants.id, id)).run()
}

/** A person nobody is registered as any more holds no data here; runs after every deletion of registrations. */
export const deleteUnlistedParticipants = (): void => {
  db()
    .delete(participants)
    .where(notInArray(participants.id, db().select({ id: registrations.participant_id }).from(registrations)))
    .run()
}

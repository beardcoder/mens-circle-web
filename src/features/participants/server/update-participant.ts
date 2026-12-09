/** The host corrects a person's details; an address belongs to one person only. */
import { and, eq, ne } from 'drizzle-orm'

import type { Person } from '@features/participants/validation'
import { db } from '@server/db/client'
import { participants } from '@server/db/schema'

/** False when the address already belongs to someone else. */
export const updateParticipant = (id: string, person: Person): boolean => {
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
}

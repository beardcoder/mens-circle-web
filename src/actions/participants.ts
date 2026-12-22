/** People (`participant.*`), for the host: one row per address, with the evenings they held a seat on. */
import { and, eq, ne } from 'drizzle-orm'
import { z } from 'zod'

import { id, required, text } from './fields'
import { db } from '@server/db/client'
import { participants } from '@server/db/schema'

import { done, gone, refuse } from './guards'

/** A person as the host types them in: seated by hand (`registration.add`) or corrected (`participant.update`). */
export const personFields = z.object({
  first_name: required(100, 'Bitte gib den Vornamen an.'),
  last_name: text(100),
  email: z
    .string({ error: 'Bitte prüfe die E-Mail-Adresse.' })
    .trim()
    .toLowerCase()
    .pipe(z.email({ error: 'Bitte prüfe die E-Mail-Adresse.' })),
  phone: text(50),
})

/** A person the host corrects: the fields and the row. */
export const personChange = personFields.extend({ id })

export const participant = {
  /** The host corrects a person's details; refused when the address belongs to someone else. */
  update({ id: personId, ...fields }: z.output<typeof personChange>) {
    if (!db().select({ id: participants.id }).from(participants).where(eq(participants.id, personId)).get()) throw gone('Diese Person')

    const taken = db()
      .select({ id: participants.id })
      .from(participants)
      .where(and(eq(participants.email, fields.email), ne(participants.id, personId)))
      .get()

    if (taken) throw refuse(409, 'Diese E-Mail-Adresse gehört schon zu einer anderen Person.')

    db().update(participants).set(fields).where(eq(participants.id, personId)).run()

    return done(`/admin/teilnehmer/${personId}`, 'saved')
  },

  /** Every detail and every registration of the person (the foreign key cascades), also for coming evenings; nobody is told. */
  remove(personId: string) {
    db().delete(participants).where(eq(participants.id, personId)).run()

    return done('/admin/teilnehmer', 'deleted')
  },
}

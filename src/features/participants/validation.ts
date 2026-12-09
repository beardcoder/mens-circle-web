/** A person as the host types him in: seated by hand (`registration.add`) or corrected (`participant.update`). */
import { z } from 'astro/zod'

import { required, text } from '@lib/fields'

/** A person as the forms, the seat and the mails take them. */
export interface Person {
  firstName: string
  lastName: string
  email: string
  phone: string
}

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

export const toPerson = (fields: z.output<typeof personFields>): Person => ({
  firstName: fields.first_name,
  lastName: fields.last_name,
  email: fields.email,
  phone: fields.phone,
})

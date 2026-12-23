import { z } from 'zod'

export const id = z.string({ error: 'Es fehlt, worum es geht.' }).min(1, { error: 'Es fehlt, worum es geht.' })

export const text = (max: number) =>
  z
    .string()
    .trim()
    .max(max, { error: `Höchstens ${max} Zeichen.` })
    .optional()
    .transform((value) => value ?? '')

export const required = (max: number, message: string) =>
  z
    .string({ error: message })
    .trim()
    .min(1, { error: message })
    .max(max, { error: `Höchstens ${max} Zeichen.` })

export const visitorEmail = z
  .string({ error: 'Bitte gib deine E-Mail-Adresse an.' })
  .trim()
  .toLowerCase()
  .pipe(z.email({ error: 'Bitte prüfe, ob deine E-Mail-Adresse richtig geschrieben ist.' }))

const PRIVACY = 'Bitte setze das Häkchen bei der Datenschutzerklärung.'

export const privacy = z.stringbool({ error: PRIVACY }).refine(Boolean, { error: PRIVACY })

export const checkbox = z.stringbool().default(false)

export const website = z.string().optional()

export const ref = z.object({ id })

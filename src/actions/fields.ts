/**
 * Field rules every form shares, read by `form()` (guards.ts, Hono's validator) from the posted form:
 * an empty field arrives as `''`, a missing one (an unticked checkbox) as `undefined`.
 */
import { z } from 'zod'

/** The row a form acts on (a hidden field). */
export const id = z.string({ error: 'Es fehlt, worum es geht.' }).min(1, { error: 'Es fehlt, worum es geht.' })

/** Optional text: an empty field reads as "". */
export const text = (max: number) =>
  z
    .string()
    .trim()
    .max(max, { error: `Höchstens ${max} Zeichen.` })
    .optional()
    .transform((value) => value ?? '')

/** Required text, with the message for an empty field. */
export const required = (max: number, message: string) =>
  z
    .string({ error: message })
    .trim()
    .min(1, { error: message })
    .max(max, { error: `Höchstens ${max} Zeichen.` })

/* The public forms, worded for the visitor. */

export const visitorEmail = z
  .string({ error: 'Bitte gib deine E-Mail-Adresse an.' })
  .trim()
  .toLowerCase()
  .pipe(z.email({ error: 'Bitte prüfe, ob deine E-Mail-Adresse richtig geschrieben ist.' }))

const PRIVACY = 'Bitte setze das Häkchen bei der Datenschutzerklärung.'

/** The consent box: ticked, it sends `on`. */
export const privacy = z.stringbool({ error: PRIVACY }).refine(Boolean, { error: PRIVACY })

/** A checkbox: ticked (`on`) or not sent at all. */
export const checkbox = z.stringbool().default(false)

/** Honeypot: real visitors never see it, so they leave it empty. */
export const website = z.string().optional()

/** A form that only names its row (a hidden `id`). */
export const ref = z.object({ id })

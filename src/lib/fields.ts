/** Field rules every form shares. Empty form fields reach the schemas as `null` or missing. */
import { z } from 'astro/zod'

/** The row a form acts on (a hidden field). */
export const id = z.string({ error: 'Es fehlt, worum es geht.' }).min(1)

/** Optional text: an empty field reads as "". */
export const text = (max: number) =>
  z
    .string()
    .trim()
    .max(max, { error: `Höchstens ${max} Zeichen.` })
    .nullish()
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

export const privacy = z.boolean().refine(Boolean, { error: 'Bitte setze das Häkchen bei der Datenschutzerklärung.' })

/** Honeypot: real visitors never see it, so they leave it empty. */
export const website = z.string().nullish()

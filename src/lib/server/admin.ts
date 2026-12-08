/**
 * What the back office's forms and pages share: the rules of its forms (the input of
 * the actions in `src/actions/admin.ts`), the note shown after a write, and the
 * suggestion for the next evening. Pure apart from `eventStore`'s read in
 * `suggestEvent`, so the tests parse the forms directly.
 */
import { z } from 'astro/zod'

import type { EventRecord } from '../shared/event-row'
import { addDays, parseClockTime, todayBerlin } from '../shared/time'
import { type EventInput, eventStore, type Person } from './stores'

export type Errors = Record<string, string>
export type Values = Record<string, string>

/** The note a page shows after a redirect (`?ok=<code>`). */
const NOTES: Record<string, string> = {
  created: 'Der Termin ist angelegt.',
  saved: 'Gespeichert.',
  published: 'Der Termin ist jetzt öffentlich.',
  'published-voice': 'Die Stimme steht jetzt auf der Website.',
  unpublished: 'Der Termin ist wieder ein Entwurf und öffentlich nicht mehr zu sehen.',
  deleted: 'Gelöscht.',
  seated: 'Der Platz ist vergeben.',
  cancelled: 'Abgesagt. Der Platz ist wieder frei.',
  restored: 'Wieder angemeldet.',
  resent: 'Die Bestätigung ist noch einmal rausgegangen.',
}

/** What a failed action says above the page when its fields carry the details. */
export const CHECK_FIELDS = 'Bitte prüfe die markierten Angaben.'

/** The note above a page: a failed action (set by the middleware) or the code a redirect asked for. */
export const noteOf = ({ url, locals }: { url: URL; locals: App.Locals }): { note?: string; noteTone: 'success' | 'error' } => {
  if (locals.actionError) return { note: locals.actionError, noteTone: 'error' }

  const code = url.searchParams.get('ok') ?? ''
  const sent = /^sent-(\d+)$/.exec(code)

  if (sent)
    return {
      note: sent[1] === '1' ? 'Die Nachricht ist an eine Person rausgegangen.' : `Die Nachricht ist an ${sent[1]} Personen rausgegangen.`,
      noteTone: 'success',
    }

  return { note: NOTES[code], noteTone: 'success' }
}

/** A refused form as typed, to fill it in again. */
export const typedValues = (form: FormData): Values =>
  Object.fromEntries([...form.entries()].flatMap(([name, value]) => (typeof value === 'string' ? [[name, value]] : [])))

/** The first message per field of a refused action's input (`error.fields`). */
export const firstErrors = (fields: Record<string, string[] | undefined>): Errors =>
  Object.fromEntries(Object.entries(fields).flatMap(([name, messages]) => (messages?.[0] ? [[name, messages[0]]] : [])))

/* ── Field rules ──────────────────────────────────────────────────────────── */

/** Optional text: an empty field reads as "". */
const text = (max: number) =>
  z
    .string()
    .trim()
    .max(max, { error: `Höchstens ${max} Zeichen.` })
    .nullish()
    .transform((value) => value ?? '')

/** Required text, with the message for an empty field. */
const required = (max: number, message: string) =>
  z
    .string({ error: message })
    .trim()
    .min(1, { error: message })
    .max(max, { error: `Höchstens ${max} Zeichen.` })

export const id = z.string({ error: 'Es fehlt, worum es geht.' }).min(1)

/** "48.8817, 12.5731" (latitude, longitude, as map apps copy it), or null. */
const parseCoordinates = (value: string): { latitude: number; longitude: number } | null => {
  const match = /^(-?\d{1,2}(?:[.,]\d+)?)\s*[,;\s]\s*(-?\d{1,3}(?:[.,]\d+)?)$/.exec(value.trim())

  if (!match) return null

  const latitude = Number(match[1].replace(',', '.'))
  const longitude = Number(match[2].replace(',', '.'))

  return Math.abs(latitude) <= 90 && Math.abs(longitude) <= 180 ? { latitude, longitude } : null
}

/** "2099-02-30" has the form of a day and is none. */
const isCalendarDay = (value: string): boolean =>
  /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(Date.parse(`${value}T12:00:00Z`)) && addDays(value, 0) === value

const isClockTime = (value: string): boolean => parseClockTime(value) !== null

const SEATS = 'Zwischen 1 und 200 Plätze.'

/** The event form's fields, as the host types them. */
export const eventFields = z.object({
  title: required(120, 'Der Termin braucht einen Titel.'),
  event_date: z.string({ error: 'Bitte wähle einen Tag.' }).trim().refine(isCalendarDay, { error: 'Bitte wähle einen Tag.' }),
  start_time: z.string({ error: 'Bitte gib den Beginn als Uhrzeit an.' }).trim().refine(isClockTime, { error: 'Bitte gib den Beginn als Uhrzeit an.' }),
  end_time: text(5).refine((value) => !value || isClockTime(value), { error: 'Bitte gib das Ende als Uhrzeit an.' }),
  max_participants: z.number({ error: SEATS }).int({ error: SEATS }).min(1, { error: SEATS }).max(200, { error: SEATS }),
  cost_basis: text(120),
  description: text(5000),
  location: text(120),
  street: text(120),
  postal_code: text(10),
  city: text(80),
  location_details: text(300),
  coordinates: text(60).refine((value) => !value || parseCoordinates(value), { error: 'Zum Beispiel: 48.8817, 12.5731' }),
  is_published: z.boolean().default(false),
})

/** The typed fields as `eventStore` takes an event. */
export const toEventInput = ({ coordinates, ...fields }: z.output<typeof eventFields>): EventInput => {
  const point = coordinates ? parseCoordinates(coordinates) : null

  return { ...fields, latitude: point?.latitude ?? null, longitude: point?.longitude ?? null }
}

/** A stored event as the form shows it. */
export const eventFormValues = (event: EventRecord): Values => ({
  title: event.title,
  event_date: event.event_date,
  start_time: event.start_time,
  end_time: event.end_time,
  max_participants: String(event.max_participants),
  cost_basis: event.cost_basis,
  location: event.location,
  street: event.street,
  postal_code: event.postal_code,
  city: event.city,
  location_details: event.location_details,
  coordinates: event.latitude !== null && event.longitude !== null ? `${event.latitude}, ${event.longitude}` : '',
  description: event.description,
  is_published: event.is_published ? '1' : '',
})

/** A person from the back office's forms. */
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

/** A voice, typed in by the host or corrected. */
export const voiceFields = z.object({
  quote: required(1000, 'Der Text braucht ein paar Sätze.').min(10, { error: 'Der Text braucht mindestens 10 Zeichen.' }),
  name: text(100),
  role: text(100),
})

/** The host's message to an evening's list. */
export const messageFields = z.object({
  id,
  subject: required(150, 'Die Nachricht braucht einen Betreff.'),
  body: required(5000, 'Die Nachricht braucht einen Text.'),
})

/* ── The next evening ─────────────────────────────────────────────────────── */

/** The first day after `after` that falls on the weekday of `like`. */
const nextSameWeekday = (like: string, after: string): string => {
  const weekday = (day: string) => new Date(`${day}T12:00:00Z`).getUTCDay()
  let day = addDays(after, 1)

  while (weekday(day) !== weekday(like)) day = addDays(day, 1)

  return day
}

/**
 * A new evening, filled in from a template (`from`, or the latest evening): same
 * title, hours, place and seats, on the template's weekday about two weeks after
 * the latest evening (or after today, once that is over). A draft until the host publishes it.
 */
export const suggestEvent = (from: EventRecord | null, today = todayBerlin()): Values => {
  const [latest] = eventStore.list({ newestFirst: true, limit: 1 })
  const template = from ?? latest

  if (!template) {
    return { title: 'Männerkreis', event_date: '', start_time: '19:00', end_time: '21:30', max_participants: '8', city: 'Straubing', is_published: '' }
  }

  const base = latest && latest.event_date > today ? latest.event_date : today

  return { ...eventFormValues(template), event_date: nextSameWeekday(template.event_date, addDays(base, 11)), is_published: '' }
}

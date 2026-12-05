/**
 * What the back office's pages share: reading and checking their forms, the short
 * notes shown after a write, and the suggestion for the next evening. The pages
 * under `src/pages/admin/` answer their own POSTs with these and redirect.
 */
import type { EventRecord } from '../shared/event-row'
import { addDays, parseClockTime, todayBerlin } from '../shared/time'
import { type EventInput, listEvents, type Person } from './store'

/** The note a page shows after a redirect (`?ok=` or `?fehler=`). */
export const NOTES: Record<string, string> = {
  created: 'Der Termin ist angelegt.',
  saved: 'Gespeichert.',
  published: 'Der Termin ist jetzt öffentlich.',
  'published-voice': 'Die Stimme steht jetzt auf der Website.',
  unpublished: 'Der Termin ist wieder ein Entwurf und öffentlich nicht mehr zu sehen.',
  deleted: 'Gelöscht.',
  seated: 'Der Platz ist vergeben.',
  'seated-mail-failed': 'Der Platz ist vergeben, aber die Bestätigung konnte nicht gesendet werden.',
  cancelled: 'Abgesagt. Der Platz ist wieder frei.',
  restored: 'Wieder angemeldet.',
  resent: 'Die Bestätigung ist noch einmal rausgegangen.',
  duplicate: 'Diese Adresse ist für den Abend schon angemeldet.',
  'mail-failed': 'Die E-Mail konnte nicht gesendet werden. Sieh im Protokoll des Servers nach.',
  'email-taken': 'Diese E-Mail-Adresse gehört schon zu einer anderen Person.',
  invalid: 'Bitte prüfe die Angaben.',
  'no-recipients': 'Für diesen Abend ist niemand angemeldet.',
}

export const field = (form: FormData, name: string, max = 500): string =>
  String(form.get(name) ?? '')
    .trim()
    .slice(0, max)

export type Errors = Record<string, string>
export type Values = Record<string, string>

const EVENT_FIELDS = [
  'title',
  'event_date',
  'start_time',
  'end_time',
  'max_participants',
  'cost_basis',
  'location',
  'street',
  'postal_code',
  'city',
  'location_details',
  'coordinates',
  'description',
] as const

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

const checkEvent = (values: Values): Errors => {
  const errors: Errors = {}
  const seats = Number(values.max_participants)

  if (!values.title) errors.title = 'Der Termin braucht einen Titel.'

  if (!isCalendarDay(values.event_date)) errors.event_date = 'Bitte wähle einen Tag.'

  if (parseClockTime(values.start_time) === null) errors.start_time = 'Bitte gib den Beginn als Uhrzeit an.'

  if (values.end_time && parseClockTime(values.end_time) === null) errors.end_time = 'Bitte gib das Ende als Uhrzeit an.'

  if (!Number.isInteger(seats) || seats < 1 || seats > 200) errors.max_participants = 'Zwischen 1 und 200 Plätze.'

  if (values.coordinates && !parseCoordinates(values.coordinates)) errors.coordinates = 'Zum Beispiel: 48.8817, 12.5731'

  return errors
}

/** The event form as typed (`values`), what is wrong with it (`errors`) and, when nothing is, the event. */
export const readEventForm = (form: FormData): { values: Values; errors: Errors; input: EventInput | null } => {
  const values = Object.fromEntries(EVENT_FIELDS.map((name) => [name, field(form, name, name === 'description' ? 5000 : 300)])) as Values

  values.is_published = form.get('is_published') ? '1' : ''

  const errors = checkEvent(values)

  if (Object.keys(errors).length > 0) return { values, errors, input: null }

  const coordinates = parseCoordinates(values.coordinates)

  return {
    values,
    errors,
    input: {
      title: values.title,
      description: values.description,
      event_date: values.event_date,
      start_time: values.start_time,
      end_time: values.end_time,
      location: values.location,
      location_details: values.location_details,
      street: values.street,
      postal_code: values.postal_code,
      city: values.city,
      latitude: coordinates?.latitude ?? null,
      longitude: coordinates?.longitude ?? null,
      max_participants: Number(values.max_participants),
      cost_basis: values.cost_basis,
      is_published: !!values.is_published,
    },
  }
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
  const [latest] = listEvents({ newestFirst: true, limit: 1 })
  const template = from ?? latest

  if (!template) {
    return { title: 'Männerkreis', event_date: '', start_time: '19:00', end_time: '21:30', max_participants: '8', city: 'Straubing', is_published: '' }
  }

  const base = latest && latest.event_date > today ? latest.event_date : today

  return { ...eventFormValues(template), event_date: nextSameWeekday(template.event_date, addDays(base, 11)), is_published: '' }
}

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

/** A person from the back office's forms; `errors` names what is missing. */
export const readPersonForm = (form: FormData): { values: Values; errors: Errors; person: Person | null } => {
  const values: Values = {
    first_name: field(form, 'first_name', 100),
    last_name: field(form, 'last_name', 100),
    email: field(form, 'email', 200).toLowerCase(),
    phone: field(form, 'phone', 50),
  }
  const errors: Errors = {}

  if (!values.first_name) errors.first_name = 'Bitte gib den Vornamen an.'

  if (!EMAIL.test(values.email)) errors.email = 'Bitte prüfe die E-Mail-Adresse.'

  const person = Object.keys(errors).length ? null : { firstName: values.first_name, lastName: values.last_name, email: values.email, phone: values.phone }

  return { values, errors, person }
}

const ERRORS = new Set(['duplicate', 'mail-failed', 'email-taken', 'invalid', 'no-recipients', 'seated-mail-failed'])

/** The note a redirect asked for (`?ok=<code>`), for AdminLayout. */
export const noteOf = (url: URL): { note?: string; noteTone: 'success' | 'error' } => {
  const code = url.searchParams.get('ok') ?? ''
  const sent = /^sent-(\d+)$/.exec(code)

  if (sent)
    return {
      note: sent[1] === '1' ? 'Die Nachricht ist an eine Person rausgegangen.' : `Die Nachricht ist an ${sent[1]} Personen rausgegangen.`,
      noteTone: 'success',
    }

  return { note: NOTES[code], noteTone: ERRORS.has(code) ? 'error' : 'success' }
}

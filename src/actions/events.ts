/**
 * Evenings (`event.*`), all for the host: the forms' rules and the writes. A new
 * evening's address (slug) is set once on creation and never changes, so links in
 * mails keep working.
 */
import { eq } from 'drizzle-orm'
import { z } from 'zod'

import type { EventRecord } from '@lib/event'
import { checkbox, id, required, text } from '@lib/fields'
import { addDays, parseClockTime } from '@lib/time'
import { db } from '@server/db/client'
import { deleteUnlistedParticipants, findEvent } from '@server/db/queries'
import { events } from '@server/db/schema'

import { done, gone } from './guards'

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
  max_participants: z.coerce.number({ error: SEATS }).int({ error: SEATS }).min(1, { error: SEATS }).max(200, { error: SEATS }),
  cost_basis: text(120),
  description: text(5000),
  location: text(120),
  street: text(120),
  postal_code: text(10),
  city: text(80),
  location_details: text(300),
  coordinates: text(60).refine((value) => !value || parseCoordinates(value), { error: 'Zum Beispiel: 48.8817, 12.5731' }),
  is_published: checkbox,
})

/** A stored evening, edited: its fields and its row. */
export const eventChange = eventFields.extend({ id })

/** What the host edits of an event, as it is stored. */
export type EventInput = Omit<z.output<typeof eventFields>, 'coordinates'> & { latitude: number | null; longitude: number | null }

/** The typed fields as an event is stored. */
export const toEventInput = ({ coordinates, ...fields }: z.output<typeof eventFields>): EventInput => {
  const point = coordinates ? parseCoordinates(coordinates) : null

  return { ...fields, latitude: point?.latitude ?? null, longitude: point?.longitude ?? null }
}

/** A stored event as the form shows it. */
export const eventFormValues = (event: EventRecord): Record<string, string> => ({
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

const slugify = (value: string): string =>
  value
    .toLowerCase()
    .replace(/ä/g, 'ae')
    .replace(/ö/g, 'oe')
    .replace(/ü/g, 'ue')
    .replace(/ß/g, 'ss')
    .normalize('NFKD')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')

/** "maennerkreis-2026-11-12", with a counter when that is taken. */
const freeSlug = (title: string, day: string): string => {
  const base = `${slugify(title) || 'termin'}-${day}`
  const taken = (slug: string) => !!db().select({ id: events.id }).from(events).where(eq(events.slug, slug)).get()
  let slug = base

  for (let n = 2; taken(slug); n++) slug = `${base}-${n}`

  return slug
}

/** The evening a form names, or a refusal when it is gone. */
export const eventOf = (eventId: string): EventRecord => {
  const found = findEvent(eventId)

  if (!found) throw gone('Diesen Termin')

  return found
}

/** An evening's page in the back office. */
export const eveningPage = (eventId: string): string => `/admin/termine/${eventId}`

/** An evening goes public, or back to a draft nobody but the host sees. */
const setPublished = (eventId: string, is_published: boolean): void => {
  db()
    .update(events)
    .set({ is_published })
    .where(eq(events.id, eventOf(eventId).id))
    .run()
}

export const event = {
  /** A new evening, a draft unless ticked public. */
  create(fields: z.output<typeof eventFields>) {
    const input = toEventInput(fields)
    const created = db()
      .insert(events)
      .values({ ...input, slug: freeSlug(input.title, input.event_date) })
      .returning({ id: events.id })
      .get()

    return done(eveningPage(created.id), 'created')
  },

  update({ id: eventId, ...fields }: z.output<typeof eventChange>) {
    db()
      .update(events)
      .set(toEventInput(fields))
      .where(eq(events.id, eventOf(eventId).id))
      .run()

    return done(eveningPage(eventId), 'saved')
  },

  publish(eventId: string) {
    setPublished(eventId, true)

    return done(eveningPage(eventId), 'published')
  },

  unpublish(eventId: string) {
    setPublished(eventId, false)

    return done(eveningPage(eventId), 'unpublished')
  },

  /** For good: its registrations and messages cascade, and people on no other list go too. Nobody is told. */
  remove(eventId: string) {
    db().delete(events).where(eq(events.id, eventId)).run()
    deleteUnlistedParticipants()

    return done('/admin/termine', 'deleted')
  },
}

/**
 * An evening as the host types it (`event.create`, `event.update`): the form's rules
 * and the stored event as the form shows it.
 */
import { z } from 'astro/zod'

import type { EventRecord } from '@features/events/event'
import { required, text } from '@lib/fields'
import { addDays, parseClockTime } from '@lib/time'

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

/** What the host edits of an event, as `save-event.ts` stores it. */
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

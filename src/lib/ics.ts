import { createEvent } from 'ics'

import site from '@data/site.json'
import type { EventDTO } from '@lib/event'
import { fullAddress } from '@lib/format'
import { zonedTime } from '@lib/time'

export interface CalendarEvent {
  id: string
  title: string
  description: string
  eventDate: string
  startTime: string
  endTime: string
  location: string
  address: string
  locationDetails: string
  costBasis: string
  latitude: number | null
  longitude: number | null
  url: string
  updatedAt?: string
}

type EventSource = Pick<
  EventDTO,
  | 'id'
  | 'title'
  | 'slug'
  | 'description'
  | 'event_date'
  | 'start_time'
  | 'end_time'
  | 'location'
  | 'location_details'
  | 'street'
  | 'postal_code'
  | 'city'
  | 'cost_basis'
  | 'latitude'
  | 'longitude'
> & { updated_at?: string }

export const calendarEventFrom = (ev: EventSource, siteUrl: string | URL): CalendarEvent => ({
  id: ev.id,
  title: ev.title,
  description: ev.description,
  eventDate: ev.event_date,
  startTime: ev.start_time,
  endTime: ev.end_time,
  location: ev.location,
  address: fullAddress(ev),
  locationDetails: ev.location_details,
  costBasis: ev.cost_basis,
  latitude: ev.latitude,
  longitude: ev.longitude,
  url: new URL(`/event/${ev.slug}`, siteUrl).href,
  updatedAt: ev.updated_at || undefined,
})

const MINUTES_WITHOUT_END = 90

const pad = (n: number) => String(n).padStart(2, '0')

const wallPlus = (wall: string, minutes: number): string => {
  const at = new Date(Date.UTC(+wall.slice(0, 4), +wall.slice(4, 6) - 1, +wall.slice(6, 8), +wall.slice(9, 11), +wall.slice(11, 13)) + minutes * 60_000)

  return `${at.getUTCFullYear()}${pad(at.getUTCMonth() + 1)}${pad(at.getUTCDate())}T${pad(at.getUTCHours())}${pad(at.getUTCMinutes())}00`
}

const eventSpan = (ev: CalendarEvent) => {
  const start = zonedTime(ev.eventDate, ev.startTime)

  if (!start) return null

  const end = zonedTime(ev.eventDate, ev.endTime)

  return end && end.date > start.date
    ? { start: start.wall, end: end.wall, startsAt: start.date.getTime(), endsAt: end.date.getTime() }
    : {
        start: start.wall,
        end: wallPlus(start.wall, MINUTES_WITHOUT_END),
        startsAt: start.date.getTime(),
        endsAt: start.date.getTime() + MINUTES_WITHOUT_END * 60_000,
      }
}

const place = (ev: CalendarEvent): string => [ev.location, ev.address].filter(Boolean).join(', ')

const notes = (ev: CalendarEvent): string =>
  [
    ev.description.trim(),
    ev.locationDetails.trim() && `So findest du hin: ${ev.locationDetails.trim()}`,
    ev.costBasis.trim() && `Beitrag: ${ev.costBasis.trim()}`,
    `Alle Infos zum Abend: ${ev.url}`,
    `Fragen: ${site.contactEmail}`,
  ]
    .filter(Boolean)
    .join('\n\n')

const modification = (updatedAt: string | undefined) => {
  const at = Date.parse(updatedAt ?? '')

  return Number.isNaN(at) ? {} : { lastModified: at, sequence: Math.floor(at / 1000) }
}

export const buildIcs = (ev: CalendarEvent, now: Date = new Date()): string => {
  const span = eventSpan(ev)

  if (!span) return ''

  const { value } = createEvent({
    productId: `-//${site.siteName}//Website//DE`,
    method: 'PUBLISH',
    calName: site.siteName,
    uid: `${ev.id}@mens-circle.de`,
    timestamp: now.getTime(),
    start: span.startsAt,
    startInputType: 'utc',
    startOutputType: 'utc',
    end: span.endsAt,
    title: ev.title,
    description: notes(ev),
    location: place(ev) || undefined,
    geo: ev.latitude !== null && ev.longitude !== null ? { lat: ev.latitude, lon: ev.longitude } : undefined,
    url: ev.url,
    status: 'CONFIRMED',
    transp: 'OPAQUE',
    classification: 'PUBLIC',
    categories: [site.siteName],
    ...modification(ev.updatedAt),
    alarms: [
      { action: 'display', description: `Morgen: ${ev.title}`, trigger: { days: 1, before: true } },
      { action: 'display', description: `In einer Stunde: ${ev.title}`, trigger: { hours: 1, before: true } },
    ],
  })

  return value ?? ''
}

export const googleCalendarUrl = (ev: CalendarEvent): string => {
  const span = eventSpan(ev)

  if (!span) return ''

  const params = new URLSearchParams({
    action: 'TEMPLATE',
    text: ev.title,
    dates: `${span.start}/${span.end}`,
    details: notes(ev),
    location: place(ev),
    ctz: 'Europe/Berlin',
  })

  return `https://calendar.google.com/calendar/render?${params}`
}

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

const icsEscape = (text: unknown): string =>
  String(text ?? '')
    .replace(/\\/g, '\\\\')
    .replace(/;/g, '\\;')
    .replace(/,/g, '\\,')
    .replace(/\r\n|\r|\n/g, '\\n')

const param = (text: string): string => `"${text.replace(/"/g, "'").replace(/\r\n|\r|\n/g, ' ')}"`

const encoder = new TextEncoder()

const fold = (line: string): string => {
  const parts: string[] = []
  let current = ''
  let octets = 0

  for (const char of line) {
    const size = encoder.encode(char).length
    const limit = parts.length === 0 ? 75 : 74

    if (octets + size > limit) {
      parts.push(current)
      current = ''
      octets = 0
    }

    current += char
    octets += size
  }

  parts.push(current)

  return parts.join('\r\n ')
}

const pad = (n: number) => String(n).padStart(2, '0')

const icsUtc = (d: Date): string =>
  `${d.getUTCFullYear()}${pad(d.getUTCMonth() + 1)}${pad(d.getUTCDate())}` + `T${pad(d.getUTCHours())}${pad(d.getUTCMinutes())}${pad(d.getUTCSeconds())}Z`

const wallPlus = (wall: string, minutes: number): string => {
  const at = Date.UTC(+wall.slice(0, 4), +wall.slice(4, 6) - 1, +wall.slice(6, 8), +wall.slice(9, 11), +wall.slice(11, 13))

  return icsUtc(new Date(at + minutes * 60_000)).slice(0, 15)
}

const eventSpan = (ev: CalendarEvent): { start: string; end: string } | null => {
  const start = zonedTime(ev.eventDate, ev.startTime)

  if (!start) return null

  const end = zonedTime(ev.eventDate, ev.endTime)

  return { start: start.wall, end: end && end.date > start.date ? end.wall : wallPlus(start.wall, 90) }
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

const hasGeo = (ev: CalendarEvent): ev is CalendarEvent & { latitude: number; longitude: number } => ev.latitude !== null && ev.longitude !== null

const VTIMEZONE = [
  'BEGIN:VTIMEZONE',
  'TZID:Europe/Berlin',
  'X-LIC-LOCATION:Europe/Berlin',
  'BEGIN:DAYLIGHT',
  'TZOFFSETFROM:+0100',
  'TZOFFSETTO:+0200',
  'TZNAME:CEST',
  'DTSTART:19700329T020000',
  'RRULE:FREQ=YEARLY;BYMONTH=3;BYDAY=-1SU',
  'END:DAYLIGHT',
  'BEGIN:STANDARD',
  'TZOFFSETFROM:+0200',
  'TZOFFSETTO:+0100',
  'TZNAME:CET',
  'DTSTART:19701025T030000',
  'RRULE:FREQ=YEARLY;BYMONTH=10;BYDAY=-1SU',
  'END:STANDARD',
  'END:VTIMEZONE',
]

const locationLines = (ev: CalendarEvent): string[] => {
  const where = place(ev)
  const lines = where ? [`LOCATION:${icsEscape(where)}`] : []

  if (!hasGeo(ev)) return lines

  return [
    ...lines,
    `GEO:${ev.latitude};${ev.longitude}`,
    `X-APPLE-STRUCTURED-LOCATION;VALUE=URI;X-ADDRESS=${param(ev.address || where)};X-APPLE-RADIUS=70;` +
      `X-TITLE=${param(ev.location || ev.address || site.siteName)}:geo:${ev.latitude},${ev.longitude}`,
  ]
}

const alarms = (ev: CalendarEvent): string[] =>
  [
    ['-P1D', `Morgen: ${ev.title}`],
    ['-PT1H', `In einer Stunde: ${ev.title}`],
  ].flatMap(([trigger, text]) => ['BEGIN:VALARM', 'ACTION:DISPLAY', `TRIGGER:${trigger}`, `DESCRIPTION:${icsEscape(text)}`, 'END:VALARM'])

export const buildIcs = (ev: CalendarEvent, now: Date = new Date()): string => {
  const span = eventSpan(ev)

  if (!span) return ''

  const modified = ev.updatedAt ? new Date(ev.updatedAt) : null
  const stamp = icsUtc(now)

  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    `PRODID:-//${site.siteName}//Website//DE`,
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    `X-WR-CALNAME:${icsEscape(site.siteName)}`,
    `NAME:${icsEscape(site.siteName)}`,
    'X-WR-TIMEZONE:Europe/Berlin',
    ...VTIMEZONE,
    'BEGIN:VEVENT',
    `UID:${ev.id}@mens-circle.de`,
    `DTSTAMP:${stamp}`,
    ...(modified && !Number.isNaN(modified.getTime()) ? [`LAST-MODIFIED:${icsUtc(modified)}`, `SEQUENCE:${Math.floor(modified.getTime() / 1000)}`] : []),
    `DTSTART;TZID=Europe/Berlin:${span.start}`,
    `DTEND;TZID=Europe/Berlin:${span.end}`,
    `SUMMARY:${icsEscape(ev.title)}`,
    `DESCRIPTION:${icsEscape(notes(ev))}`,
    ...locationLines(ev),
    `URL;VALUE=URI:${ev.url}`,
    'STATUS:CONFIRMED',
    'TRANSP:OPAQUE',
    'CLASS:PUBLIC',
    `CATEGORIES:${icsEscape(site.siteName)}`,
    'COLOR:chocolate',
    ...(hasGeo(ev) ? ['X-APPLE-TRAVEL-ADVISORY-BEHAVIOR:AUTOMATIC'] : []),
    ...alarms(ev),
    'END:VEVENT',
    'END:VCALENDAR',
  ]

  return `${lines.map(fold).join('\r\n')}\r\n`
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

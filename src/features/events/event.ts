/**
 * A stored event as the pages, mails and the back office read it: the `events` row
 * plus the seats its registrations hold, and the views the pages render of it (the
 * next-date state, the one summary every date shows, the public list). Pure, so the
 * public pages and the admin share one shape (dates stay the site's Berlin day and
 * `HH:MM`, lib/time.ts); `unavailable` must never read as "no date planned".
 */
import site from '@data/site.json'
import { eventDay, formatDateLong, formatTimeRange, isPast } from '@lib/time'

/** Public event shape. */
export interface EventDTO {
  id: string
  title: string
  slug: string
  description: string
  event_date: string // calendar day, "2026-11-12" (lib/time.ts)
  start_time: string // HH:MM
  end_time: string // HH:MM
  location: string
  location_details: string
  street: string
  postal_code: string
  city: string
  latitude: number | null
  longitude: number | null
  max_participants: number
  cost_basis: string
  image_url: string | null
  available_spots: number
  is_full: boolean
  is_past: boolean
}

/** The `events` columns the site reads, as `server.ts` selects them. */
export interface EventRow {
  id: string
  title: string
  slug: string
  description: string
  event_date: string
  start_time: string
  end_time: string
  location: string
  location_details: string
  street: string
  postal_code: string
  city: string
  latitude: number | null
  longitude: number | null
  max_participants: number
  cost_basis: string
  is_published: boolean
  updated_at: string
  /** Counted by the query that read the row. */
  seats_taken?: number
}

/** The event as the server holds it: the public DTO plus what only the server needs. */
export interface EventRecord extends EventDTO {
  is_published: boolean
  seats_taken: number
  updated_at: string
}

export const eventFromRow = (row: EventRow): EventRecord => {
  const seatsTaken = row.seats_taken ?? 0
  const day = eventDay(row.event_date)
  const max = Math.max(0, row.max_participants)
  const available = Math.max(0, max - seatsTaken)

  return {
    id: row.id,
    title: row.title.trim(),
    slug: row.slug,
    description: row.description.trim(),
    event_date: day,
    start_time: row.start_time,
    end_time: row.end_time,
    location: row.location.trim(),
    location_details: row.location_details.trim(),
    street: row.street.trim(),
    postal_code: row.postal_code.trim(),
    city: row.city.trim(),
    latitude: row.latitude,
    longitude: row.longitude,
    max_participants: max,
    cost_basis: row.cost_basis.trim(),
    image_url: null,
    available_spots: available,
    is_full: available <= 0,
    is_past: isPast(day),
    is_published: row.is_published,
    seats_taken: seatsTaken,
    updated_at: row.updated_at,
  }
}

/** City, then venue name, then home town. */
export const eventPlace = (event: EventDTO): string => event.city?.trim() || event.location?.trim() || site.geo.locality

export type NextEventStatus = 'scheduled' | 'none' | 'unavailable'

/** The upcoming event reduced to the strings the pages show. */
interface NextEventSummary {
  slug: string
  /** ISO day for `<time>`. */
  day: string
  /** "Donnerstag, 18. September 2026" */
  dateLabel: string
  /** "19:00–21:30 Uhr", or empty when no time is set. */
  timeRange: string
  /** City, then venue name, then the site's own locality. */
  place: string
  /** Free-text participation fee, empty when not set. */
  costBasis: string
  isFull: boolean
  availableSpots: number
  maxParticipants: number
}

const summarizeNextEvent = (event: EventDTO | null): NextEventSummary | null =>
  event && {
    slug: event.slug,
    day: eventDay(event.event_date),
    dateLabel: formatDateLong(event.event_date),
    timeRange: formatTimeRange(event.start_time, event.end_time),
    place: eventPlace(event),
    costBasis: event.cost_basis?.trim() ?? '',
    isFull: event.is_full,
    availableSpots: event.available_spots,
    maxParticipants: event.max_participants,
  }

export interface DateStatus {
  status: NextEventStatus
  next: NextEventSummary | null
}

export const dateStatus = (status: NextEventStatus, event: EventDTO | null): DateStatus => {
  const next = status === 'scheduled' ? summarizeNextEvent(event) : null

  return { status, next }
}

/**
 * A fee as a short main value and a note: "Auf Spendenbasis (Empfehlung 15–25 €)"
 * becomes "Auf Spendenbasis" and "Empfehlung 15–25 €", so a long fee never blows
 * up a row of facts. Without a fee: the circle's standing rule.
 */
export const splitFee = (costBasis = ''): { main: string; note: string } => {
  const fee = costBasis.trim()

  if (!fee) return { main: 'Spendenbasis', note: 'Du gibst, was für dich machbar ist' }

  const bracketed = /^(.+?)\s*\((.+)\)\s*$/.exec(fee)

  if (bracketed) return { main: bracketed[1].trim(), note: bracketed[2].trim() }

  const parted = /^(.{4,28}?)\s*[,;–]\s+(.+)$/.exec(fee)

  if (parted) return { main: parted[1].trim(), note: parted[2].trim() }

  return { main: fee, note: '' }
}

/** The facts of a dated summary, as data: components choose labels and layout. */
interface SummaryFacts {
  /** "19:00–21:30 Uhr", or "Abends" when no time is set. */
  time: string
  place: string
  /** The fee's main value (`splitFee`). */
  fee: string
  /** "5 von 12 Plätzen frei", "Ausgebucht" or "Hat stattgefunden". */
  seats: string
}

/**
 * Everything an event summary shows, in every state. Scheduled and past dates
 * name time, place, fee and seats in the same four facts. Empty and error states
 * are rendered separately by EventAvailability.
 */
export interface SummaryView {
  state: 'open' | 'full' | 'past'
  /** The label above the date: "Nächster Termin", "Termin", … */
  kicker: string
  /** Two fixed lines: the weekday and the date ("Freitag," / "16. Oktober 2026"), or the state in words. */
  title: [string, string]
  /** ISO day for `<time>`, when the title is a date. */
  datetime: string
  facts: SummaryFacts
  /** The circle's seats, drawn around the date; `null` once the evening is past. */
  seats: { total: number; free: number } | null
  /** The situational action; `null` where the page already offers it. */
  action: { label: string; href: string } | null
}

/** "Freitag, 16. Oktober 2026" → ["Freitag,", "16. Oktober 2026"]. */
const dateLines = (dateLabel: string): [string, string] => {
  const [weekday, ...rest] = dateLabel.split(', ')

  return rest.length ? [`${weekday},`, rest.join(', ')] : [dateLabel, '']
}

const seatsText = (event: NextEventSummary): string => (event.isFull ? 'Ausgebucht' : `${event.availableSpots} von ${event.maxParticipants} Plätzen frei`)

/** Time, place, fee and seats of a dated summary. */
const dateFacts = (next: NextEventSummary, seats = seatsText(next)): SummaryFacts => ({
  time: next.timeRange || 'Abends',
  place: next.place,
  fee: splitFee(next.costBasis).main,
  seats,
})

/** The summary of one event, as listed on /event or opening its own page. */
export const eventView = (event: EventDTO, kicker: string, withAction = true): SummaryView => {
  const next = summarizeNextEvent(event)!
  const state = event.is_past ? 'past' : event.is_full ? 'full' : 'open'

  return {
    state,
    kicker: state === 'full' ? `${kicker} · ausgebucht` : kicker,
    title: dateLines(next.dateLabel),
    datetime: next.day,
    facts: dateFacts(next, event.is_past ? 'Hat stattgefunden' : undefined),
    seats: event.is_past ? null : { total: next.maxParticipants, free: event.is_full ? 0 : Math.max(0, next.availableSpots) },
    action: withAction && !event.is_past ? { label: event.is_full ? 'Zum Termin' : 'Zur Anmeldung', href: `/event/${event.slug}` } : null,
  }
}

/** An evening as the public pages list it: only fields already displayed publicly; never addresses or participant data. */
export interface PublicEvent {
  id: string
  slug: string
  view: SummaryView
  availableSpots: number
  maxParticipants: number
  isPast: boolean
}

export interface PublicEvents {
  status: 'scheduled' | 'none'
  events: PublicEvent[]
  next: DateStatus['next']
  fee: { main: string; note: string }
}

export const toPublicEvent = (event: EventDTO): PublicEvent => ({
  id: event.id,
  slug: event.slug,
  view: eventView(event, 'Nächster Termin'),
  availableSpots: event.available_spots,
  maxParticipants: event.max_participants,
  isPast: event.is_past,
})

/** The upcoming evenings as home and /event show them. */
export const toPublicEvents = (events: EventDTO[]): PublicEvents => {
  const status = events.length > 0 ? 'scheduled' : 'none'

  return {
    fee: splitFee(events[0]?.cost_basis),
    status,
    events: events.map(toPublicEvent),
    next: dateStatus(status, events[0] ?? null).next,
  }
}

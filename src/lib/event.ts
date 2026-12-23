import site from '@data/site.json'
import { eventDay, formatDateLong, formatTimeRange, isPast } from '@lib/time'

export interface EventDTO {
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
  available_spots: number
  is_full: boolean
  is_past: boolean
}

export interface EventRecord extends EventDTO {
  is_published: boolean
  seats_taken: number
  updated_at: string
}

type EventRow = Omit<EventRecord, 'available_spots' | 'is_full' | 'is_past' | 'seats_taken'> & { seats_taken?: number }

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
    available_spots: available,
    is_full: available <= 0,
    is_past: isPast(day),
    is_published: row.is_published,
    seats_taken: seatsTaken,
    updated_at: row.updated_at,
  }
}

export const eventPlace = (event: EventDTO): string => event.city?.trim() || event.location?.trim() || site.geo.locality

export const splitFee = (costBasis = ''): { main: string; note: string } => {
  const fee = costBasis.trim()

  if (!fee) return { main: 'Spendenbasis', note: 'Du gibst, was für dich machbar ist' }

  const bracketed = /^(.+?)\s*\((.+)\)\s*$/.exec(fee)

  if (bracketed) return { main: bracketed[1].trim(), note: bracketed[2].trim() }

  const parted = /^(.{4,28}?)\s*[,;–]\s+(.+)$/.exec(fee)

  if (parted) return { main: parted[1].trim(), note: parted[2].trim() }

  return { main: fee, note: '' }
}

export interface SummaryView {
  state: 'open' | 'full' | 'past'
  kicker: string
  title: [string, string]
  datetime: string
  facts: { time: string; place: string; fee: string; seats: string }
  seats: { total: number; free: number } | null
  action: { label: string; href: string } | null
}

const dateLines = (dateLabel: string): [string, string] => {
  const [weekday, ...rest] = dateLabel.split(', ')

  return rest.length ? [`${weekday},`, rest.join(', ')] : [dateLabel, '']
}

const seatsText = (event: EventDTO): string => {
  if (event.is_past) return 'Hat stattgefunden'

  return event.is_full ? 'Ausgebucht' : `${event.available_spots} von ${event.max_participants} Plätzen frei`
}

export const eventView = (event: EventDTO, kicker: string, withAction = true): SummaryView => {
  const state = event.is_past ? 'past' : event.is_full ? 'full' : 'open'

  return {
    state,
    kicker: state === 'full' ? `${kicker} · ausgebucht` : kicker,
    title: dateLines(formatDateLong(event.event_date)),
    datetime: eventDay(event.event_date),
    facts: {
      time: formatTimeRange(event.start_time, event.end_time) || 'Abends',
      place: eventPlace(event),
      fee: splitFee(event.cost_basis).main,
      seats: seatsText(event),
    },
    seats: event.is_past ? null : { total: event.max_participants, free: event.is_full ? 0 : Math.max(0, event.available_spots) },
    action: withAction && !event.is_past ? { label: event.is_full ? 'Zum Termin' : 'Zur Anmeldung', href: `/event/${event.slug}` } : null,
  }
}

export interface PublicEvent {
  slug: string
  view: SummaryView
}

export const toPublicEvent = (event: EventDTO): PublicEvent => ({ slug: event.slug, view: eventView(event, 'Nächster Termin') })

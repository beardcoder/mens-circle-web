/**
 * A stored event as the pages, mails and the back office read it: the `events` row
 * plus the seats its registrations hold. Pure, so the public pages and the admin
 * share one shape (dates stay the site's Berlin day and `HH:MM`, lib/time.ts).
 */
import { eventDay, isPast } from '@lib/time'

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

/** The `events` columns the site reads, as `server/queries.ts` selects them. */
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

export const eventFromRow = (row: EventRow, seatsTaken = row.seats_taken ?? 0): EventRecord => {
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

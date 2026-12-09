/** An evening as the public pages list it: only fields already displayed publicly; never addresses or participant data. */
import type { EventDTO } from '@features/events/event'
import { type DateStatus, dateStatus, eventView, splitFee, type SummaryView } from '@features/events/status'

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

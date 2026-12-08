/* eslint-disable no-console */
/**
 * What the public pages read: published events with their free seats and the
 * published voices. A failed read is `unavailable`, never "no date planned".
 */
import type { TestimonialDTO } from '../shared/dto'
import type { EventRecord } from '../shared/event-row'
import { todayBerlin } from '../shared/time'
import { eventStore, testimonialStore } from './stores'

/** Every upcoming published event, soonest first; `unavailable` when they cannot be read. */
export const fetchUpcomingEventsState = (limit = 12): { status: 'scheduled' | 'none' | 'unavailable'; events: EventRecord[] } => {
  try {
    const events = eventStore.list({ from: todayBerlin(), published: true, limit })

    return { status: events.length > 0 ? 'scheduled' : 'none', events }
  } catch (err) {
    console.error('[content] upcoming events failed', String(err))

    return { status: 'unavailable', events: [] }
  }
}

/** One published event by slug. */
export const fetchEventState = (slug: string): { status: 'ok' | 'not-found' | 'unavailable'; event: EventRecord | null } => {
  try {
    const event = eventStore.bySlug(slug)

    return event?.is_published ? { status: 'ok', event } : { status: 'not-found', event: null }
  } catch (err) {
    console.error('[content] event failed', String(err))

    return { status: 'unavailable', event: null }
  }
}

/** Every published event, newest first (the sitemap); null when they cannot be read. */
export const fetchPublishedEvents = (): EventRecord[] | null => {
  try {
    return eventStore.list({ published: true, newestFirst: true, limit: 1000 })
  } catch (err) {
    console.error('[content] events failed', String(err))

    return null
  }
}

/** Published voices, newest first, and whether they could be read at all. */
export const fetchTestimonialsState = (limit = 200): { status: 'ok' | 'unavailable'; testimonials: TestimonialDTO[] } => {
  try {
    return { status: 'ok', testimonials: testimonialStore.published(limit) }
  } catch (err) {
    console.error('[content] testimonials failed', String(err))

    return { status: 'unavailable', testimonials: [] }
  }
}

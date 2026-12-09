/* eslint-disable no-console */
/**
 * What the public routes read of the evenings. A failed read is `unavailable` (the
 * route answers 503 and caches nothing), never "no date planned" or "not found".
 */
import type { EventRecord } from '@features/events/event'
import { type PublicEvents, toPublicEvents } from '@features/events/public-event'
import { todayBerlin } from '@lib/time'

import { findPublishedEvent, listEvents } from './queries'

/** Every upcoming published evening, soonest first, for home and /event; null when they cannot be read. */
export const readSchedule = (limit = 12): PublicEvents | null => {
  try {
    return toPublicEvents(listEvents({ from: todayBerlin(), published: true, limit }))
  } catch (err) {
    console.error('[events] upcoming events failed', String(err))

    return null
  }
}

/** One published evening by its address. */
export const readPublishedEvent = (slug: string): { status: 'ok'; event: EventRecord } | { status: 'not-found' | 'unavailable'; event: null } => {
  try {
    const event = findPublishedEvent(slug)

    return event ? { status: 'ok', event } : { status: 'not-found', event: null }
  } catch (err) {
    console.error('[events] event failed', String(err))

    return { status: 'unavailable', event: null }
  }
}

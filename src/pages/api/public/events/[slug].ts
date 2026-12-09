/** Live seats for the registration island; the page renders the same snapshot first. */
import type { APIRoute } from 'astro'

import { toPublicEvent } from '@features/events/public-event'
import { readPublishedEvent } from '@features/events/server/public-reads'
import { PUBLIC_CACHE } from '@server/public-cache'

const failure = (status: number, message: string): Response => Response.json({ message }, { status, headers: { 'Cache-Control': 'no-store' } })

export const GET: APIRoute = ({ params, cache }) => {
  const { status, event } = readPublishedEvent(params.slug ?? '')

  if (status === 'not-found') return failure(404, 'Dieser Termin wurde nicht gefunden.')

  if (!event) return failure(503, 'Der Termin ist gerade nicht abrufbar.')

  cache.set(PUBLIC_CACHE)

  return Response.json(toPublicEvent(event), { headers: { 'X-Content-Type-Options': 'nosniff' } })
}

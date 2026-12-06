/** `GET /flyer.pdf`: the flyer of the next evening, by redirect; 404 while none is planned. */
import type { APIRoute } from 'astro'

import { fetchUpcomingEventsState } from '@lib/server/content'

export const prerender = false

export const GET: APIRoute = async ({ redirect }) => {
  const { status, events } = await fetchUpcomingEventsState(1)
  const next = events[0]

  if (next) return redirect(`/event/${next.slug}/flyer.pdf`, 302)

  return new Response(status === 'unavailable' ? 'Die Termine konnten gerade nicht geladen werden.' : 'Der nächste Termin steht noch aus.', {
    status: status === 'unavailable' ? 503 : 404,
    headers: { 'content-type': 'text/plain; charset=utf-8', 'cache-control': 'no-store' },
  })
}

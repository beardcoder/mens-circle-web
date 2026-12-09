/** `GET /flyer.pdf`: the flyer of the next evening, by redirect; 404 while none is planned. */
import type { APIRoute } from 'astro'

import { readSchedule } from '@features/events/server/public-reads'

export const prerender = false

export const GET: APIRoute = ({ redirect }) => {
  const schedule = readSchedule(1)
  const next = schedule?.events[0]

  if (next) return redirect(`/event/${next.slug}/flyer.pdf`, 302)

  return new Response(!schedule ? 'Die Termine konnten gerade nicht geladen werden.' : 'Der nächste Termin steht noch aus.', {
    status: schedule ? 404 : 503,
    headers: { 'content-type': 'text/plain; charset=utf-8', 'cache-control': 'no-store' },
  })
}

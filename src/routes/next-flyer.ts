/** `GET /flyer.pdf`: the flyer of the next evening, by redirect; 404 while none is planned. */
import { Hono } from 'hono'

import type { AppEnv } from '@lib/page'
import { readSchedule } from '@server/db/queries'

export default new Hono<AppEnv>().get('/', (c) => {
  const schedule = readSchedule(1)
  const next = schedule?.events[0]

  if (next) return c.redirect(`/event/${next.slug}/flyer.pdf`)

  return schedule
    ? c.text('Der nächste Termin steht noch aus.', 404, { 'Cache-Control': 'no-store' })
    : c.text('Die Termine konnten gerade nicht geladen werden.', 503, { 'Cache-Control': 'no-store' })
})

/** Readiness probe: `GET /health`, polled every 30 s by the Docker HEALTHCHECK. */
import { Hono } from 'hono'

import type { AppEnv } from '@lib/page'
import { db } from '@server/db/client'
import { events } from '@server/db/schema'

/** Whether the database answers a real read. */
const databaseAnswers = (): boolean => {
  try {
    db().select({ id: events.id }).from(events).limit(1).get()

    return true
  } catch (err) {
    // eslint-disable-next-line no-console
    console.error('[health] database unavailable', String(err))

    return false
  }
}

/** `ok` only while the database answers a query; a broken volume or file is a 503. Never stored by a proxy or the browser. */
export default new Hono<AppEnv>().get('/', (c) => {
  c.header('Cache-Control', 'no-store')

  return databaseAnswers() ? c.text('ok') : c.text('database unavailable', 503)
})

/** Readiness probe: `GET /health`, polled every 30 s by the Docker HEALTHCHECK. */
import { Hono } from 'hono'

import type { AppEnv } from '@lib/page'
import { databaseAnswers } from '@server/db/client'

/** `ok` only while the database answers a query; a broken volume or file is a 503. Never stored by a proxy or the browser. */
export default new Hono<AppEnv>().get('/', (c) => {
  c.header('Cache-Control', 'no-store')

  return databaseAnswers() ? c.text('ok') : c.text('database unavailable', 503)
})

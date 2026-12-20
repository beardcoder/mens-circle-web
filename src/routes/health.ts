/** Readiness probe: `GET /health`, polled every 30 s by the Docker HEALTHCHECK. */
import { databaseAnswers } from '@server/db/client'

import type { Route } from '../http/route'

// Never let a proxy or the browser serve a stale answer.
const headers = { 'content-type': 'text/plain; charset=utf-8', 'cache-control': 'no-store' }

export default {
  /** `ok` only while the database answers a query; a broken volume or file is a 503. A HEAD probe gets the same status (Bun answers HEAD from GET). */
  GET: () => (databaseAnswers() ? new Response('ok', { status: 200, headers }) : new Response('database unavailable', { status: 503, headers })),
} satisfies Route

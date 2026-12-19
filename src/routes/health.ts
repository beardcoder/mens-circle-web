/** Readiness probe: `GET /health`, polled every 30 s by the Docker HEALTHCHECK. */
import { databaseAnswers } from '@server/db/client'

import { endpoint } from '../http/route'

// Never let a proxy or the browser serve a stale answer.
const headers = { 'content-type': 'text/plain; charset=utf-8', 'cache-control': 'no-store' }

export default endpoint({
  /** `ok` only while the database answers a query; a broken volume or file is a 503. */
  GET: () => (databaseAnswers() ? new Response('ok', { status: 200, headers }) : new Response('database unavailable', { status: 503, headers })),

  // A HEAD probe (wget --spider, most orchestrators) answers the same status without a body.
  HEAD: () => new Response(null, { status: databaseAnswers() ? 200 : 503, headers }),
})

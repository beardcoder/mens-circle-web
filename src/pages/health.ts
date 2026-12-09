/** Readiness probe: `GET /health`, polled every 30 s by the Docker HEALTHCHECK. */
import type { APIRoute } from 'astro'

import { databaseAnswers } from '@server/db/client'

export const prerender = false

// Never let a proxy or the browser serve a stale answer.
const headers = { 'content-type': 'text/plain; charset=utf-8', 'cache-control': 'no-store' }

/** `ok` only while the database answers a query; a broken volume or file is a 503. */
export const GET: APIRoute = () =>
  databaseAnswers() ? new Response('ok', { status: 200, headers }) : new Response('database unavailable', { status: 503, headers })

// A HEAD probe (wget --spider, most orchestrators) must not fall through to the
// 404 route just because only GET is exported.
export const HEAD: APIRoute = () => new Response(null, { status: databaseAnswers() ? 200 : 503, headers })

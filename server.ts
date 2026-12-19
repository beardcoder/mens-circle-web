/**
 * The production server: the site (src/app.ts) on Bun.serve. One process: the route
 * cache, the rate limit and the scheduler live in it, so more than one replica is not
 * supported. No compression here (the proxy and Cloudflare do it).
 */
import { createSite } from './src/app'
import { staticFiles } from './src/http/static'
import { startScheduler } from './src/server/scheduler'

const site = createSite(staticFiles(import.meta.dir, { development: process.env.NODE_ENV === 'development' }))
const hostname = process.env.HOST ?? 'localhost'

const server = Bun.serve({
  hostname,
  port: Number(process.env.PORT ?? 4321),
  // A form posts at most a few kilobytes.
  maxRequestBodySize: 1_048_576,
  fetch: (request, bun) => site.fetch(request, bun.requestIP(request)?.address),
  error(error) {
    console.error(error)

    return new Response('Internal Server Error', { status: 500 })
  },
})

console.info(`Server listening on http://${hostname}:${server.port}`)

// The reminders and the deletion of old registrations (scheduler.ts).
startScheduler()

// Finish in-flight requests on SIGTERM (Coolify) or SIGINT, then exit; give up after a minute.
let stopping = false

const shutdown = (): void => {
  if (stopping) return

  stopping = true
  setTimeout(() => process.exit(1), 60_000).unref()
  void server.stop().then(() => process.exit(0))
}

process.on('SIGTERM', shutdown)
process.on('SIGINT', shutdown)

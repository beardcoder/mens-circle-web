/**
 * The production server: the site (src/app.ts) on Bun.serve. One process: the route
 * cache, the rate limit and the scheduler live in it, so more than one replica is not
 * supported. No compression here (the proxy and Cloudflare do it).
 */
import './src/zod'

import { join } from 'node:path'

import { createSite } from './src/app'
import { staticFiles } from './src/http/static'
import { useMigrations } from './src/server/db/client'
import { startScheduler } from './src/server/scheduler'

const port = Number(process.env.PORT ?? 4321)

// `--health`: the image's probe. Asks the server running on this machine (same `PORT`)
// and exits 0 or 1.
if (process.argv.includes('--health')) {
  const healthy = await fetch(`http://127.0.0.1:${port}/health`).then(
    (response) => response.ok,
    () => false,
  )

  process.exit(healthy ? 0 : 1)
}

// The project, /app in the image, or the files embedded in the compiled executable
// (`bun run compile`): public/, dist/assets and drizzle/ sit beside this file.
const root = import.meta.dir

useMigrations(join(root, 'drizzle'))

const site = createSite(staticFiles(root, { development: process.env.NODE_ENV === 'development' }))
const hostname = process.env.HOST ?? 'localhost'

const server = Bun.serve({
  hostname,
  port,
  // A form posts at most a few kilobytes.
  maxRequestBodySize: 1_048_576,
  ...site,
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

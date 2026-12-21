/**
 * The production server: the Hono app (src/app.tsx) on Bun.serve, with the build's
 * manifest (`vite build`) and the scheduler. One process: the page cache, the rate
 * limits and the scheduler live in it, so more than one replica is not supported. No
 * compression here (the proxy and Cloudflare do it). In development `vite` serves the
 * app instead (vite.config.ts).
 */
import './src/zod'

import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'

import app from './src/app'
import { useAssets, type ViteManifest } from './src/lib/assets'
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

// The project, or the files embedded in the compiled executable (`bun run compile`):
// dist/ (with .vite/manifest.json) and drizzle/ sit beside this file.
const root = import.meta.dir
const manifest = join(root, 'dist', '.vite', 'manifest.json')

useMigrations(join(root, 'drizzle'))

if (existsSync(manifest)) useAssets(JSON.parse(readFileSync(manifest, 'utf8')) as ViteManifest)

const hostname = process.env.HOST ?? 'localhost'

const server = Bun.serve({
  hostname,
  port,
  // A form posts at most a few kilobytes.
  maxRequestBodySize: 1_048_576,
  fetch: app.fetch,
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

import './src/zod'

import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'

import app from './src/app'
import { useAssets, type ViteManifest } from './src/lib/assets'
import { startScheduler } from './src/server/scheduler'

const port = Number(process.env.PORT ?? 4321)

if (process.argv.includes('--health')) {
  const healthy = await fetch(`http://127.0.0.1:${port}/health`).then(
    (response) => response.ok,
    () => false,
  )

  process.exit(healthy ? 0 : 1)
}

const manifest = join(import.meta.dir, 'dist', '.vite', 'manifest.json')

if (existsSync(manifest)) useAssets(JSON.parse(readFileSync(manifest, 'utf8')) as ViteManifest)

const hostname = process.env.HOST ?? 'localhost'

const server = Bun.serve({
  hostname,
  port,
  maxRequestBodySize: 1_048_576,
  fetch: app.fetch,
})

console.info(`Server listening on http://${hostname}:${server.port}`)

startScheduler()

let stopping = false

const shutdown = (): void => {
  if (stopping) return

  stopping = true
  setTimeout(() => process.exit(1), 60_000).unref()
  void server.stop().then(() => process.exit(0))
}

process.on('SIGTERM', shutdown)
process.on('SIGINT', shutdown)

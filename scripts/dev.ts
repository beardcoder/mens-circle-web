/**
 * `bun run dev`: the assets built readable (scripts/build.ts --dev, stable names) and
 * rebuilt when a stylesheet, view or client script changes; the server on
 * http://localhost:4321, restarted by `bun --watch` when its code changes. Reload the
 * browser to see a change.
 */
import { watch } from 'node:fs'
import { join } from 'node:path'

const root = join(import.meta.dir, '..')

const build = (): Promise<number> => Bun.spawn([process.execPath, 'scripts/build.ts', '--dev'], { cwd: root, stdout: 'inherit', stderr: 'inherit' }).exited

await build()

const server = Bun.spawn([process.execPath, '--watch', 'server.ts'], {
  cwd: root,
  stdout: 'inherit',
  stderr: 'inherit',
  env: { ...process.env, NODE_ENV: 'development' },
})

let pending: ReturnType<typeof setTimeout> | undefined

watch(join(root, 'src'), { recursive: true }, (_event, file) => {
  if (!file || !/\.(css|tsx?|svg)$/.test(file)) return

  clearTimeout(pending)
  pending = setTimeout(() => void build(), 150)
})

const stop = (): void => {
  server.kill()
  process.exit(0)
}

process.on('SIGINT', stop)
process.on('SIGTERM', stop)

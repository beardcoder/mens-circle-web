/**
 * The server Lighthouse CI measures (lighthouserc.json, `startServerCommand`): the
 * built site in a disposable EmDash sandbox with an upcoming evening, a few seats
 * taken and a voice, so the home page and /event render as they do live. The
 * build names its database relative to the working directory, so without a
 * sandbox the server finds no database and every page answers 503. Prints the
 * server's own "Server listening" line; stops the server and removes the sandbox
 * when it is stopped itself.
 */
import { join } from 'node:path'

import { block, createSandbox, evening, root } from './emdash-sandbox'

/** A Berlin calendar day `days` from today, as `YYYY-MM-DD`. */
const dayFromNow = (days: number): string => new Date(Date.now() + days * 86_400_000).toLocaleDateString('sv-SE', { timeZone: 'Europe/Berlin' })

const sandbox = await createSandbox('lighthouse')

await sandbox.seed({
  events: [
    {
      id: 'next',
      slug: 'naechster-abend',
      data: {
        title: 'Männerkreis',
        ...evening(dayFromNow(14)),
        max_participants: 8,
        location: 'Gemeindehaus',
        street: 'Teststraße 1',
        postal_code: '94315',
        city: 'Straubing',
        description: block('Ein Abend im Kreis.'),
      },
    },
    { id: 'later', slug: 'spaeter', data: { title: 'Männerkreis', ...evening(dayFromNow(42)), max_participants: 8, city: 'Straubing' } },
  ],
  registrations: [
    { id: 'a', data: { first_name: 'A', last_name: 'Test', email: 'a@example.invalid', event: '$ref:next' } },
    { id: 'b', data: { first_name: 'B', last_name: 'Test', email: 'b@example.invalid', event: '$ref:next' } },
  ],
  testimonials: [{ id: 'tom', data: { quote: 'Ein ruhiger, ehrlicher Abend.', name: 'Tom' } }],
})

const server = Bun.spawn([process.execPath, '--no-env-file', join(root, 'server.ts')], {
  cwd: sandbox.dir,
  env: { PATH: process.env.PATH, HOST: process.env.HOST ?? '127.0.0.1', PORT: process.env.PORT ?? '4321' },
  stdout: 'inherit',
  stderr: 'inherit',
})

const stop = async (): Promise<void> => {
  server.kill()
  await server.exited
  await sandbox.remove()
  process.exit(0)
}

process.on('SIGINT', stop)
process.on('SIGTERM', stop)

await server.exited
await sandbox.remove()

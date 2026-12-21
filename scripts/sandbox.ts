/**
 * A disposable site for the checks that run the built server: a temporary directory
 * with its own SQLite file (`DATABASE_PATH` of the server started there) and a few
 * rows written into it through drizzle.
 */
import { mkdir, mkdtemp, rm, symlink } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

import { type Db, openDatabase } from '../src/server/db/client'
import { events, participants, registrations, testimonials } from '../src/server/db/schema'

export const root = new URL('..', import.meta.url).pathname

export interface SandboxContent {
  /** An evening from 19:00 to 21:30; published unless `draft`. */
  events?: Array<{
    id: string
    slug: string
    day: string
    seats: number
    draft?: boolean
    title?: string
    city?: string
    location?: string
    street?: string
    postalCode?: string
    description?: string
  }>
  registrations?: Array<{ id: string; event: string; first: string; last: string; email: string }>
  testimonials?: Array<{ id: string; quote: string; name?: string; draft?: boolean }>
}

export async function createSandbox(name: string) {
  const dir = await mkdtemp(join(tmpdir(), `mens-circle-${name}-`))
  const dbFile = join(dir, 'data', 'mens-circle.db')

  // The server reads the migrations from its working directory, and Bun the JSX setting
  // from the tsconfig.json there, as in the image.
  await symlink(join(root, 'src'), join(dir, 'src'))
  await symlink(join(root, 'drizzle'), join(dir, 'drizzle'))
  await symlink(join(root, 'tsconfig.json'), join(dir, 'tsconfig.json'))
  await mkdir(join(dir, 'data'), { recursive: true })

  const withDb = (run: (db: Db) => void): void => {
    const db = openDatabase(dbFile)

    run(db)
    db.$client.close()
  }

  withDb(() => undefined)

  return {
    dir,
    dbFile,

    seed(content: SandboxContent): void {
      withDb((db) => {
        for (const e of content.events ?? []) {
          db.insert(events)
            .values({
              id: e.id,
              slug: e.slug,
              title: e.title ?? 'Männerkreis',
              description: e.description,
              event_date: e.day,
              start_time: '19:00',
              end_time: '21:30',
              location: e.location,
              street: e.street,
              postal_code: e.postalCode,
              city: e.city,
              max_participants: e.seats,
              is_published: !e.draft,
            })
            .run()
        }

        for (const r of content.registrations ?? []) {
          db.insert(participants)
            .values({ id: `p-${r.id}`, first_name: r.first, last_name: r.last, email: r.email })
            .run()
          db.insert(registrations)
            .values({ id: r.id, participant_id: `p-${r.id}`, event_id: r.event, status: 'registered', registered_at: new Date().toISOString() })
            .run()
        }

        for (const t of content.testimonials ?? []) {
          db.insert(testimonials)
            .values({ id: t.id, quote: t.quote, author_name: t.name, is_published: !t.draft, published_at: t.draft ? null : new Date().toISOString() })
            .run()
        }
      })
    },

    /** A statement run on the database, also while a server reads it (WAL). */
    exec(statement: string): void {
      withDb((db) => db.$client.run(statement))
    },

    /**
     * A failed read: the table is gone (renamed). Renaming a column is not enough:
     * SQLite reads an unknown double-quoted column name as a string literal.
     */
    breakTable(table: 'events' | 'testimonials'): void {
      this.exec(`ALTER TABLE ${table} RENAME TO ${table}_gone`)
    },

    /**
     * The built server on a free local port, run in this site with only the given env
     * (no `.env`); resolves once it answers, throws with its stderr if it never does.
     * With `SERVER_BINARY` set (build/mens-circle from `bun run compile`), the
     * compiled executable runs instead of server.ts.
     */
    async startServer(env: Record<string, string | undefined>): Promise<{ origin: string; stop: () => Promise<void> }> {
      const reservation = Bun.serve({ hostname: '127.0.0.1', port: 0, fetch: () => new Response() })
      const port = reservation.port!

      await reservation.stop(true)

      const binary = process.env.SERVER_BINARY
      const command = binary ? [join(root, binary)] : [process.execPath, '--no-env-file', join(root, 'server.ts')]
      const child = Bun.spawn(command, {
        cwd: dir,
        env: { PATH: process.env.PATH, NODE_ENV: 'test', HOST: '127.0.0.1', PORT: String(port), DATABASE_PATH: dbFile, ...env },
        stdout: 'ignore',
        stderr: 'pipe',
      })
      // Read all along: an unread pipe would block the server once it fills.
      const errors = new Response(child.stderr).text()
      const origin = `http://127.0.0.1:${port}`

      const stop = async (): Promise<void> => {
        child.kill()
        await child.exited
        await errors
      }

      for (let attempt = 0; attempt < 100; attempt++) {
        const up = await fetch(`${origin}/favicon.svg`).then(
          (r) => r.ok,
          () => false,
        )

        if (up) return { origin, stop }

        if (child.exitCode !== null) break

        await Bun.sleep(50)
      }

      await stop()
      throw new Error(`Production server did not start\n${await errors}`)
    },

    remove: () => rm(dir, { recursive: true, force: true }),
  }
}

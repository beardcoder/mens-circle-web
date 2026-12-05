/**
 * A disposable site for the checks that run the built server: a temporary directory
 * with its own SQLite file (`DATABASE_PATH` of the server started there) and a few
 * rows written straight into it.
 */
import { mkdir, mkdtemp, rm, symlink } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { Database } from 'bun:sqlite'

import { openDatabase } from '../src/lib/server/db'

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

  // The mail font route reads `src/assets/mail` from the working directory, as in the image.
  await symlink(join(root, 'src'), join(dir, 'src'))
  await mkdir(join(dir, 'data'), { recursive: true })
  openDatabase(dbFile).close()

  const withDb = (run: (db: Database) => void): void => {
    const db = new Database(dbFile)

    run(db)
    db.close()
  }

  const now = new Date().toISOString()

  return {
    dir,
    dbFile,

    seed(content: SandboxContent): void {
      withDb((db) => {
        for (const e of content.events ?? []) {
          const row = { title: 'Männerkreis', description: '', location: '', street: '', postalCode: '', city: '', draft: false, ...e }

          db.query(
            `insert into events (id, slug, title, description, event_date, start_time, end_time, location, street, postal_code, city, max_participants, is_published, created_at, updated_at)
             values (?, ?, ?, ?, ?, '19:00', '21:30', ?, ?, ?, ?, ?, ?, ?, ?)`,
          ).run(
            row.id,
            row.slug,
            row.title,
            row.description,
            row.day,
            row.location,
            row.street,
            row.postalCode,
            row.city,
            row.seats,
            Number(!row.draft),
            now,
            now,
          )
        }

        for (const r of content.registrations ?? []) {
          db.query('insert into participants (id, first_name, last_name, email, created_at, updated_at) values (?, ?, ?, ?, ?, ?)').run(
            `p-${r.id}`,
            r.first,
            r.last,
            r.email,
            now,
            now,
          )
          db.query(
            "insert into registrations (id, participant_id, event_id, status, registered_at, created_at, updated_at) values (?, ?, ?, 'registered', ?, ?, ?)",
          ).run(r.id, `p-${r.id}`, r.event, now, now, now)
        }

        for (const t of content.testimonials ?? []) {
          db.query('insert into testimonials (id, quote, author_name, is_published, published_at, created_at, updated_at) values (?, ?, ?, ?, ?, ?, ?)').run(
            t.id,
            t.quote,
            t.name ?? '',
            t.draft ? 0 : 1,
            t.draft ? null : now,
            now,
            now,
          )
        }
      })
    },

    /** A failed read: a column every query of the table names is gone. */
    breakTable(table: 'events' | 'testimonials'): void {
      const column = table === 'events' ? 'event_date' : 'quote'

      withDb((db) => db.exec(`ALTER TABLE ${table} RENAME COLUMN ${column} TO ${column}_gone`))
    },

    remove: () => rm(dir, { recursive: true, force: true }),
  }
}

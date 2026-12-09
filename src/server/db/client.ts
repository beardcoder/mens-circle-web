/**
 * The site's one database: a SQLite file (`DATABASE_PATH`) behind drizzle, opened on
 * first use (nothing opens on import). Opening applies the migrations in `drizzle/`
 * (`bun run db:generate` writes them from schema.ts). A file written before drizzle
 * is adopted as it is: the columns the first back office lacked are added, and the
 * baseline migration only creates what is missing.
 */
import { mkdirSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { Database } from 'bun:sqlite'

import { type BunSQLiteDatabase, drizzle } from 'drizzle-orm/bun-sqlite'
import { migrate } from 'drizzle-orm/bun-sqlite/migrator'

import { config } from '@server/config'
import * as schema from '@server/db/schema'

export type Db = BunSQLiteDatabase<typeof schema> & { $client: Database }

/** Read from the working directory, as in the image (`/app/drizzle`). */
const MIGRATIONS = resolve('drizzle')

/** Columns a database from the first back office may lack. */
const FIRST_BACK_OFFICE: Array<[table: string, column: string, definition: string]> = [
  ['registrations', 'note', "text not null default ''"],
  ['registrations', 'confirmation_sent_at', 'text'],
  ['registrations', 'reminder_sent_at', 'text'],
  ['registrations', 'deleted', 'text'],
  ['events', 'deleted', 'text'],
  ['testimonials', 'deleted', 'text'],
  ['testimonials', 'published_at', 'text'],
  ['testimonials', 'sort_order', 'integer not null default 0'],
]

const adoptFirstBackOffice = (client: Database): void => {
  for (const [table, column, definition] of FIRST_BACK_OFFICE) {
    const columns = client.query('select name from pragma_table_info(?)').all(table) as Array<{ name: string }>

    if (columns.length > 0 && !columns.some((c) => c.name === column)) client.run(`alter table ${table} add column ${column} ${definition}`)
  }
}

/** Opens (and creates) a database file, or `:memory:` for tests, migrated to the schema. */
export const openDatabase = (path: string): Db => {
  if (path !== ':memory:') mkdirSync(dirname(path), { recursive: true })

  const client = new Database(path, { create: true, strict: true })

  client.run('pragma journal_mode = WAL; pragma foreign_keys = ON; pragma busy_timeout = 5000;')
  adoptFirstBackOffice(client)

  const database = drizzle({ client, schema })

  migrate(database, { migrationsFolder: MIGRATIONS })

  return database
}

let current: Db | null = null

/** The app's database, opened on first use from `config.DATABASE_PATH`. */
export const db = (): Db => (current ??= openDatabase(config.DATABASE_PATH))

/** Tests hand in their own (in-memory) database. */
export const useDatabase = (database: Db | null): void => {
  current = database
}

/** Whether the database answers a real read (the health probe). */
export const databaseAnswers = (): boolean => {
  try {
    db().select({ id: schema.events.id }).from(schema.events).limit(1).get()

    return true
  } catch (err) {
    // eslint-disable-next-line no-console
    console.error('[health] database unavailable', String(err))

    return false
  }
}

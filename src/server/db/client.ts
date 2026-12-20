/**
 * The site's one database: a SQLite file (`DATABASE_PATH`) behind drizzle, opened on
 * first use (nothing opens on import). Opening applies the migrations in `drizzle/`
 * (`bun run db:generate` writes them from schema.ts).
 */
import { mkdirSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { Database } from 'bun:sqlite'

import { type BunSQLiteDatabase, drizzle } from 'drizzle-orm/bun-sqlite'
import { migrate } from 'drizzle-orm/bun-sqlite/migrator'

import { config } from '@server/config'
import * as schema from '@server/db/schema'

export type Db = BunSQLiteDatabase<typeof schema> & { $client: Database }

/** `drizzle/` in the working directory, unless server.ts names the one beside it (in the binary, the embedded copy). */
let migrations = resolve('drizzle')

export const useMigrations = (folder: string): void => {
  migrations = folder
}

/** Opens (and creates) a database file, or `:memory:` for tests, migrated to the schema. */
export const openDatabase = (path: string): Db => {
  if (path !== ':memory:') mkdirSync(dirname(path), { recursive: true })

  const client = new Database(path, { create: true, strict: true })

  client.run('pragma journal_mode = WAL; pragma foreign_keys = ON; pragma busy_timeout = 5000;')

  const database = drizzle({ client, schema })

  migrate(database, { migrationsFolder: migrations })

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

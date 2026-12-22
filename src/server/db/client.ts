/**
 * The site's one database: a SQLite file (`DATABASE_PATH`) behind drizzle, opened on
 * first use (nothing opens on import). Opening applies the migrations in `drizzle/`
 * (`bun run db:generate` writes them from schema.ts).
 */
import { mkdirSync } from 'node:fs'
import { dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import { Database } from 'bun:sqlite'

import { type BunSQLiteDatabase, drizzle } from 'drizzle-orm/bun-sqlite'
import { migrate } from 'drizzle-orm/bun-sqlite/migrator'

import { config } from '@server/config'
import * as schema from '@server/db/schema'

export type Db = BunSQLiteDatabase<typeof schema> & { $client: Database }

/** drizzle/ in the project, or its copy embedded in the compiled executable. */
const migrations = fileURLToPath(new URL('../../../drizzle', import.meta.url))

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

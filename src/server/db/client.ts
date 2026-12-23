import { mkdirSync } from 'node:fs'
import { dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import { Database } from 'bun:sqlite'

import { type BunSQLiteDatabase, drizzle } from 'drizzle-orm/bun-sqlite'
import { migrate } from 'drizzle-orm/bun-sqlite/migrator'

import { config } from '@server/config'
import * as schema from '@server/db/schema'

export type Db = BunSQLiteDatabase<typeof schema> & { $client: Database }

const migrations = fileURLToPath(new URL('../../../drizzle', import.meta.url))

export const openDatabase = (path: string): Db => {
  if (path !== ':memory:') mkdirSync(dirname(path), { recursive: true })

  const client = new Database(path, { create: true, strict: true })

  client.run('pragma journal_mode = WAL; pragma foreign_keys = ON; pragma busy_timeout = 5000;')

  const database = drizzle({ client, schema })

  migrate(database, { migrationsFolder: migrations })

  return database
}

let current: Db | null = null

export const db = (): Db => (current ??= openDatabase(config.DATABASE_PATH))

export const useDatabase = (database: Db | null): void => {
  current = database
}

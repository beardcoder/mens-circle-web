/**
 * The site's one database: a SQLite file opened with `bun:sqlite` on first use
 * (nothing opens on import). `ensureSchema` creates what is missing and adds columns
 * a file from the first back office lacks, so that file (`mens-circle.db`) is taken
 * over as it is. Ids are UUID text, timestamps ISO-8601 UTC, an event's day
 * "YYYY-MM-DD" in Berlin, booleans integers.
 */
import { mkdirSync } from 'node:fs'
import { dirname } from 'node:path'
import { Database } from 'bun:sqlite'

import { config } from './config'

const TABLES = `
create table if not exists events (
  id text primary key,
  title text not null,
  slug text not null,
  description text not null default '',
  event_date text not null,
  start_time text not null default '',
  end_time text not null default '',
  location text not null default '',
  location_details text not null default '',
  street text not null default '',
  postal_code text not null default '',
  city text not null default '',
  latitude real,
  longitude real,
  max_participants integer not null default 8,
  cost_basis text not null default '',
  is_published integer not null default 0,
  deleted text,
  created_at text not null,
  updated_at text not null
);
create table if not exists participants (
  id text primary key,
  first_name text not null default '',
  last_name text not null default '',
  email text not null,
  phone text not null default '',
  created_at text not null,
  updated_at text not null
);
create table if not exists registrations (
  id text primary key,
  participant_id text not null references participants(id) on delete cascade,
  event_id text not null references events(id) on delete cascade,
  status text not null,
  registered_at text,
  cancelled_at text,
  confirmation_sent_at text,
  reminder_sent_at text,
  note text not null default '',
  deleted text,
  created_at text not null,
  updated_at text not null
);
create table if not exists testimonials (
  id text primary key,
  quote text not null,
  author_name text not null default '',
  email text not null default '',
  role text not null default '',
  is_published integer not null default 0,
  published_at text,
  sort_order integer not null default 0,
  deleted text,
  created_at text not null,
  updated_at text not null
);
create table if not exists admin_sessions (
  token_hash text primary key,
  expires_at text not null,
  created_at text not null
);
create table if not exists event_messages (
  id text primary key,
  event_id text not null references events(id) on delete cascade,
  subject text not null,
  body text not null,
  recipients integer not null default 0,
  failed integer not null default 0,
  sent_at text not null
);
create table if not exists meta (
  key text primary key,
  value text not null
);
`

/** Columns a database from the first back office may lack. */
const COLUMNS: Array<[table: string, column: string, definition: string]> = [
  ['registrations', 'note', "text not null default ''"],
  ['registrations', 'confirmation_sent_at', 'text'],
  ['registrations', 'reminder_sent_at', 'text'],
  ['registrations', 'deleted', 'text'],
  ['events', 'deleted', 'text'],
  ['testimonials', 'deleted', 'text'],
  ['testimonials', 'published_at', 'text'],
  ['testimonials', 'sort_order', 'integer not null default 0'],
]

const INDEXES = `
create unique index if not exists idx_events_slug on events (slug);
create index if not exists idx_events_date on events (event_date);
create unique index if not exists idx_participants_email on participants (email);
create unique index if not exists idx_registrations_participant_event on registrations (participant_id, event_id);
create index if not exists idx_registrations_event on registrations (event_id);
create index if not exists idx_event_messages_event on event_messages (event_id);
`

export const ensureSchema = (database: Database): void => {
  database.exec(TABLES)

  for (const [table, column, definition] of COLUMNS) {
    const columns = database.query('select name from pragma_table_info(?)').all(table) as Array<{ name: string }>

    if (columns.length > 0 && !columns.some((c) => c.name === column)) database.exec(`alter table ${table} add column ${column} ${definition}`)
  }

  database.exec(INDEXES)
}

/** Opens (and creates) a database file, or `:memory:` for tests. */
export const openDatabase = (path: string): Database => {
  if (path !== ':memory:') mkdirSync(dirname(path), { recursive: true })

  const database = new Database(path, { create: true, strict: true })

  database.exec('pragma journal_mode = WAL; pragma foreign_keys = ON; pragma busy_timeout = 5000;')
  ensureSchema(database)

  return database
}

let current: Database | null = null

/** The app's database, opened on first use from `config.DATABASE_PATH`. */
export const db = (): Database => (current ??= openDatabase(config.DATABASE_PATH))

/** Tests hand in their own (in-memory) database. */
export const useDatabase = (database: Database | null): void => {
  current = database
}

export const newId = (): string => crypto.randomUUID()
export const nowIso = (): string => new Date().toISOString()

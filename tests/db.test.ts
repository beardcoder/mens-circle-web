import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { Database } from 'bun:sqlite'

import { expect, test } from 'bun:test'
import { sql } from 'drizzle-orm'
import { drizzle } from 'drizzle-orm/bun-sqlite'
import { migrate } from 'drizzle-orm/bun-sqlite/migrator'

/** A database migrated only up to `tag`, as production stood then; `rest()` applies the migrations after it. */
const databaseAt = (tag: string) => {
  const folder = mkdtempSync(join(tmpdir(), 'migrations-'))
  const journal = JSON.parse(readFileSync('drizzle/meta/_journal.json', 'utf8')) as { entries: Array<{ tag: string }> }
  const upTo = journal.entries.findIndex((entry) => entry.tag === tag) + 1

  cpSync('drizzle', folder, { recursive: true })
  writeFileSync(join(folder, 'meta/_journal.json'), JSON.stringify({ ...journal, entries: journal.entries.slice(0, upTo) }))

  const client = new Database(':memory:', { strict: true })

  client.run('pragma foreign_keys = ON')

  const database = drizzle({ client })

  migrate(database, { migrationsFolder: folder })
  rmSync(folder, { recursive: true })

  return { client, database, rest: () => migrate(database, { migrationsFolder: 'drizzle' }) }
}

test('the legacy statuses are retired: an attended seat stays a seat, a waiting list place is cancelled', () => {
  const { client, database, rest } = databaseAt('0000_baseline')

  client.run(`
    insert into events (id, title, slug, event_date, created_at, updated_at) values ('e1', 'Männerkreis', 'maennerkreis-2099-01-01', '2099-01-01', '2026-01-01', '2026-01-01');
    insert into participants (id, email, created_at, updated_at) values ('p1', 'anton@example.invalid', '2026-01-01', '2026-01-01'), ('p2', 'berta@example.invalid', '2026-01-01', '2026-01-01');
    insert into registrations (id, participant_id, event_id, status, created_at, updated_at)
      values ('r1', 'p1', 'e1', 'attended', '2026-01-01', '2026-01-01'), ('r2', 'p2', 'e1', 'waitlist', '2026-01-01', '2026-01-01');
  `)
  rest()

  expect(database.all(sql`select id, status from registrations order by id`)).toEqual([
    { id: 'r1', status: 'registered' },
    { id: 'r2', status: 'cancelled' },
  ])
})

test('rows the first back office only marked deleted go for good, and whoever is on no list with them', () => {
  const { client, database, rest } = databaseAt('0001_retire-legacy-statuses')

  client.run(`
    create index idx_testimonials_public_order on testimonials (is_published, sort_order, created_at desc) where testimonials.deleted is null;
    insert into events (id, title, slug, event_date, deleted, created_at, updated_at) values
      ('e1', 'Männerkreis', 'a', '2099-01-01', null, '2026-01-01', '2026-01-01'),
      ('e2', 'Männerkreis', 'b', '2099-02-01', '2026-01-02', '2026-01-01', '2026-01-01');
    insert into participants (id, email, created_at, updated_at) values
      ('p1', 'anton@example.invalid', '2026-01-01', '2026-01-01'),
      ('p2', 'berta@example.invalid', '2026-01-01', '2026-01-01'),
      ('p3', 'carl@example.invalid', '2026-01-01', '2026-01-01');
    insert into registrations (id, participant_id, event_id, status, deleted, created_at, updated_at) values
      ('r1', 'p1', 'e1', 'registered', null, '2026-01-01', '2026-01-01'),
      ('r2', 'p2', 'e1', 'registered', '2026-01-02', '2026-01-01', '2026-01-01'),
      ('r3', 'p3', 'e2', 'registered', null, '2026-01-01', '2026-01-01');
    insert into testimonials (id, quote, email, deleted, created_at, updated_at) values
      ('t1', 'Gut.', 'dora@example.invalid', null, '2026-01-01', '2026-01-01'),
      ('t2', 'Weg.', 'emil@example.invalid', '2026-01-02', '2026-01-01', '2026-01-01');
  `)
  rest()

  expect(database.all(sql`select id from events`)).toEqual([{ id: 'e1' }])
  expect(database.all(sql`select id from registrations`)).toEqual([{ id: 'r1' }])
  expect(database.all(sql`select id from participants`)).toEqual([{ id: 'p1' }])
  expect(database.all(sql`select id from testimonials`)).toEqual([{ id: 't1' }])
  expect(database.all<{ name: string }>(sql`select name from pragma_table_info('testimonials')`).map((column) => column.name)).not.toContain('email')
})

test('the first back office mail queue and job log are dropped', () => {
  const { client, database, rest } = databaseAt('0002_drop-soft-deletes')

  client.run(`
    create table delivery_jobs (id text primary key not null, registration_id text not null references registrations(id) on delete cascade);
    create index idx_delivery_due on delivery_jobs (id);
    create table operation_status (name text primary key not null, last_run_at text not null);
  `)
  rest()

  expect(database.all(sql`select name from sqlite_master where name in ('delivery_jobs', 'operation_status', 'idx_delivery_due')`)).toEqual([])
})

import { expect, test } from 'bun:test'

import { sql } from 'drizzle-orm'
import { migrate } from 'drizzle-orm/bun-sqlite/migrator'

import { openDatabase } from '../../src/server/db/client'

test('the legacy statuses are retired: an attended seat stays a seat, a waiting list place is cancelled', () => {
  const database = openDatabase(':memory:')
  const client = database.$client

  client.run(`
    insert into events (id, title, slug, event_date, created_at, updated_at) values ('e1', 'Männerkreis', 'maennerkreis-2099-01-01', '2099-01-01', '2026-01-01', '2026-01-01');
    insert into participants (id, email, created_at, updated_at) values ('p1', 'anton@example.invalid', '2026-01-01', '2026-01-01'), ('p2', 'berta@example.invalid', '2026-01-01', '2026-01-01');
    insert into registrations (id, participant_id, event_id, status, created_at, updated_at)
      values ('r1', 'p1', 'e1', 'attended', '2026-01-01', '2026-01-01'), ('r2', 'p2', 'e1', 'waitlist', '2026-01-01', '2026-01-01');
  `)
  // Forget the retiring migration, so migrating again applies it to these rows.
  client.run('delete from __drizzle_migrations where created_at = (select max(created_at) from __drizzle_migrations)')
  migrate(database, { migrationsFolder: 'drizzle' })

  expect(database.all(sql`select id, status from registrations order by id`)).toEqual([
    { id: 'r1', status: 'registered' },
    { id: 'r2', status: 'cancelled' },
  ])
})

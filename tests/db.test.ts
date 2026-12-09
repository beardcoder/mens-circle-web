import { afterEach, expect, test } from 'bun:test'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { Database } from 'bun:sqlite'

import { findPublishedEvent } from '../src/features/events/server/queries'
import { listParticipants } from '../src/features/participants/server/queries'
import { listRegistrations } from '../src/features/registrations/server/queries'
import { listPublishedTestimonials } from '../src/features/testimonials/server/queries'
import { openDatabase, useDatabase } from '../src/server/db/client'

const dirs: string[] = []

afterEach(() => {
  useDatabase(null)
  for (const dir of dirs.splice(0)) rmSync(dir, { recursive: true, force: true })
})

/** A file as the first back office left it: no migrations table, some columns missing. */
const firstBackOffice = (): string => {
  const dir = mkdtempSync(join(tmpdir(), 'mens-circle-db-'))
  const file = join(dir, 'mens-circle.db')
  const old = new Database(file)

  dirs.push(dir)
  old.run(`
    create table events (id text primary key, title text not null, slug text not null, description text not null default '',
      event_date text not null, start_time text not null default '', end_time text not null default '', location text not null default '',
      location_details text not null default '', street text not null default '', postal_code text not null default '', city text not null default '',
      latitude real, longitude real, max_participants integer not null default 8, cost_basis text not null default '',
      is_published integer not null default 0, created_at text not null, updated_at text not null);
    create table participants (id text primary key, first_name text not null default '', last_name text not null default '', email text not null,
      phone text not null default '', created_at text not null, updated_at text not null);
    create table registrations (id text primary key, participant_id text not null, event_id text not null, status text not null,
      registered_at text, cancelled_at text, created_at text not null, updated_at text not null);
    create table testimonials (id text primary key, quote text not null, author_name text not null default '', email text not null default '',
      role text not null default '', is_published integer not null default 0, created_at text not null, updated_at text not null);
    insert into events (id, title, slug, event_date, max_participants, is_published, created_at, updated_at)
      values ('e1', 'Männerkreis', 'maennerkreis-2099-01-01', '2099-01-01', 8, 1, '2026-01-01', '2026-01-01');
    insert into participants (id, first_name, email, created_at, updated_at) values ('p1', 'Anton', 'anton@example.invalid', '2026-01-01', '2026-01-01');
    insert into registrations (id, participant_id, event_id, status, created_at, updated_at) values ('r1', 'p1', 'e1', 'attended', '2026-01-01', '2026-01-01');
    insert into testimonials (id, quote, is_published, created_at, updated_at) values ('t1', 'Ein ruhiger Abend.', 1, '2026-01-01', '2026-01-01');
  `)
  old.close()

  return file
}

test('a database of the first back office is adopted with its rows', () => {
  const file = firstBackOffice()

  useDatabase(openDatabase(file))
  expect(findPublishedEvent('maennerkreis-2099-01-01')).toMatchObject({ id: 'e1', seats_taken: 1, is_published: true })
  expect(listRegistrations('e1')).toMatchObject([{ first_name: 'Anton', note: '', reminder_sent_at: null }])
  expect(listParticipants()).toMatchObject([{ first_name: 'Anton', evenings: 1, last_day: '2099-01-01' }])
  expect(listPublishedTestimonials()).toEqual([{ quote: 'Ein ruhiger Abend.', author: null, role: null }])

  // Opening it again changes nothing: the baseline is recorded once.
  const again = openDatabase(file)

  expect(again.$client.query('select count(*) as n from __drizzle_migrations').get()).toEqual({ n: 1 })
})

/**
 * Every query the site runs, for the public pages and the back office alike:
 * events with their seats, registrations with the person behind them, people,
 * voices, sign-in sessions and the messages sent to an evening. Synchronous
 * (`bun:sqlite`); rows soft-deleted by the first back office (`deleted`) stay unseen.
 */
import type { TestimonialDTO } from '../shared/dto'
import { type EventRecord, eventFromRow, type EventRow } from '../shared/event-row'
import type { EventMessageRecord, ParticipantRecord, Person, RegistrationRecord, TestimonialRecord } from '../shared/records'
import { db, newId, nowIso } from './db'

export type { EventMessageRecord, ParticipantRecord, Person, RegistrationRecord, TestimonialRecord }

const SEATS = "(select count(*) from registrations r where r.event_id = e.id and r.deleted is null and r.status in ('registered', 'attended'))"
const EVENT = `select e.*, ${SEATS} as seats_taken from events e where e.deleted is null`

/* ── Events ───────────────────────────────────────────────────────────────── */

export const eventById = (id: string): EventRecord | null => {
  const row = db().query(`${EVENT} and e.id = ?`).get(id) as EventRow | null

  return row && eventFromRow(row)
}

export const eventBySlug = (slug: string): EventRecord | null => {
  const row = db().query(`${EVENT} and e.slug = ?`).get(slug) as EventRow | null

  return row && eventFromRow(row)
}

/** Events by day: `from` inclusive, `before` exclusive; soonest first unless `newestFirst`. */
export const listEvents = (filter: { from?: string; before?: string; published?: boolean; newestFirst?: boolean; limit?: number } = {}): EventRecord[] => {
  const where: string[] = []
  const values: Array<string | number> = []

  const add = (condition: string, value: string | number): void => {
    where.push(condition)
    values.push(value)
  }

  if (filter.from) add('e.event_date >= ?', filter.from)

  if (filter.before) add('e.event_date < ?', filter.before)

  if (filter.published !== undefined) add('e.is_published = ?', Number(filter.published))

  const sql = `${EVENT}${where.map((w) => ` and ${w}`).join('')} order by e.event_date ${filter.newestFirst ? 'desc' : 'asc'}, e.start_time limit ?`

  return (
    db()
      .query(sql)
      .all(...values, filter.limit ?? 500) as EventRow[]
  ).map((row) => eventFromRow(row))
}

/** What the host edits of an event. */
export interface EventInput {
  title: string
  description: string
  event_date: string
  start_time: string
  end_time: string
  location: string
  location_details: string
  street: string
  postal_code: string
  city: string
  latitude: number | null
  longitude: number | null
  max_participants: number
  cost_basis: string
  is_published: boolean
}

const slugify = (value: string): string =>
  value
    .toLowerCase()
    .replace(/ä/g, 'ae')
    .replace(/ö/g, 'oe')
    .replace(/ü/g, 'ue')
    .replace(/ß/g, 'ss')
    .normalize('NFKD')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')

/** "maennerkreis-2026-11-12", with a counter when that is taken (by any row, deleted ones included). */
const freeSlug = (title: string, day: string): string => {
  const base = `${slugify(title) || 'termin'}-${day}`
  const taken = (slug: string) => !!db().query('select 1 from events where slug = ?').get(slug)
  let slug = base

  for (let n = 2; taken(slug); n++) slug = `${base}-${n}`

  return slug
}

const EVENT_COLUMNS = [
  'title',
  'description',
  'event_date',
  'start_time',
  'end_time',
  'location',
  'location_details',
  'street',
  'postal_code',
  'city',
  'latitude',
  'longitude',
  'max_participants',
  'cost_basis',
  'is_published',
] as const

const eventValues = (input: EventInput) => EVENT_COLUMNS.map((column) => (column === 'is_published' ? Number(input.is_published) : input[column]))

/** A new event; its address (slug) is set once and never changes, so links in mails keep working. */
export const createEvent = (input: EventInput): EventRecord => {
  const id = newId()
  const now = nowIso()

  db()
    .query(`insert into events (id, slug, ${EVENT_COLUMNS.join(', ')}, created_at, updated_at) values (?, ?, ${EVENT_COLUMNS.map(() => '?').join(', ')}, ?, ?)`)
    .run(id, freeSlug(input.title, input.event_date), ...eventValues(input), now, now)

  return eventById(id)!
}

export const updateEvent = (id: string, input: EventInput): void => {
  db()
    .query(`update events set ${EVENT_COLUMNS.map((column) => `${column} = ?`).join(', ')}, updated_at = ? where id = ?`)
    .run(...eventValues(input), nowIso(), id)
}

export const setEventPublished = (id: string, published: boolean): void => {
  db().query('update events set is_published = ?, updated_at = ? where id = ?').run(Number(published), nowIso(), id)
}

/** Removes the event for good, with its registrations and messages. */
export const deleteEvent = (id: string): void => {
  db().query('delete from events where id = ?').run(id)
  deleteOrphanParticipants()
}

/* ── Registrations ────────────────────────────────────────────────────────── */

const REGISTRATION = `
  select r.id, r.event_id, r.participant_id, r.status, r.note, r.registered_at, r.cancelled_at,
         r.confirmation_sent_at, r.reminder_sent_at, r.created_at,
         p.first_name, p.last_name, p.email, p.phone
  from registrations r join participants p on p.id = r.participant_id
  where r.deleted is null`

/** Everyone on an evening's list: seats first, then by name. */
export const registrationsOf = (eventId: string): RegistrationRecord[] =>
  db()
    .query(`${REGISTRATION} and r.event_id = ? order by r.status in ('registered', 'attended') desc, p.first_name collate nocase, p.last_name collate nocase`)
    .all(eventId) as RegistrationRecord[]

export const registrationById = (id: string): RegistrationRecord | null => db().query(`${REGISTRATION} and r.id = ?`).get(id) as RegistrationRecord | null

export type SeatResult = { ok: true; registration: RegistrationRecord; seatsTaken: number } | { ok: false; reason: 'duplicate' | 'full' }

/** The person with this address, created or brought up to date with what was typed. */
const upsertParticipant = (person: Person): string => {
  const now = nowIso()
  const existing = db().query('select id from participants where email = ?').get(person.email) as { id: string } | null

  if (existing) {
    db()
      .query("update participants set first_name = ?, last_name = ?, phone = case when ? = '' then phone else ? end, updated_at = ? where id = ?")
      .run(person.firstName, person.lastName, person.phone, person.phone, now, existing.id)

    return existing.id
  }

  const id = newId()

  db()
    .query('insert into participants (id, first_name, last_name, email, phone, created_at, updated_at) values (?, ?, ?, ?, ?, ?, ?)')
    .run(id, person.firstName, person.lastName, person.email, person.phone, now, now)

  return id
}

/**
 * Takes a seat, in one transaction: the count and the insert cannot be parted by
 * another sign-up. A cancelled registration of the same person is taken up again
 * (one row per person and evening). `overbook` lets the host seat someone on a full
 * evening.
 */
export const takeSeat = (eventId: string, person: Person, options: { overbook?: boolean } = {}): SeatResult =>
  db().transaction((): SeatResult => {
    const event = eventById(eventId)

    if (!event) return { ok: false, reason: 'full' }

    const known = db().query('select id from participants where email = ?').get(person.email) as { id: string } | null
    const existing = known
      ? (db().query('select id, status, deleted from registrations where participant_id = ? and event_id = ?').get(known.id, eventId) as {
          id: string
          status: string
          deleted: string | null
        } | null)
      : null

    if (existing && !existing.deleted && ['registered', 'attended'].includes(existing.status)) return { ok: false, reason: 'duplicate' }

    if (event.is_full && !options.overbook) return { ok: false, reason: 'full' }

    const participantId = upsertParticipant(person)
    const now = nowIso()
    const id = existing?.id ?? newId()

    if (existing) {
      db()
        .query(
          "update registrations set status = 'registered', registered_at = ?, cancelled_at = null, confirmation_sent_at = null, reminder_sent_at = null, deleted = null, updated_at = ? where id = ?",
        )
        .run(now, now, id)
    } else {
      db()
        .query(
          "insert into registrations (id, participant_id, event_id, status, registered_at, created_at, updated_at) values (?, ?, ?, 'registered', ?, ?, ?)",
        )
        .run(id, participantId, eventId, now, now, now)
    }

    return { ok: true, registration: registrationById(id)!, seatsTaken: event.seats_taken + 1 }
  })()

/** Cancels (frees the seat) or reinstates a registration. */
export const setRegistrationStatus = (id: string, status: 'registered' | 'cancelled'): void => {
  const now = nowIso()

  if (status === 'cancelled') db().query("update registrations set status = 'cancelled', cancelled_at = ?, updated_at = ? where id = ?").run(now, now, id)
  else
    db()
      .query("update registrations set status = 'registered', cancelled_at = null, registered_at = coalesce(registered_at, ?), updated_at = ? where id = ?")
      .run(now, now, id)
}

export const setRegistrationNote = (id: string, note: string): void => {
  db().query('update registrations set note = ?, updated_at = ? where id = ?').run(note, nowIso(), id)
}

export const stampRegistration = (id: string, column: 'confirmation_sent_at' | 'reminder_sent_at', at = nowIso()): void => {
  db().query(`update registrations set ${column} = ? where id = ?`).run(at, id)
}

export const deleteRegistration = (id: string): void => {
  db().query('delete from registrations where id = ?').run(id)
  deleteOrphanParticipants()
}

/** Deletes every registration of events before `day`; returns how many. */
export const deleteRegistrationsBefore = (day: string): number => {
  const { changes } = db().query('delete from registrations where event_id in (select id from events where substr(event_date, 1, 10) < ?)').run(day)

  deleteOrphanParticipants()

  return changes
}

/* ── People ───────────────────────────────────────────────────────────────── */

/** A person nobody is registered as any more holds no data here. */
const deleteOrphanParticipants = (): void => {
  db().query('delete from participants where id not in (select participant_id from registrations)').run()
}

const PARTICIPANT = `
  select p.*,
    (select count(*) from registrations r join events e on e.id = r.event_id
      where r.participant_id = p.id and r.deleted is null and e.deleted is null and r.status in ('registered', 'attended')) as evenings,
    (select max(substr(e.event_date, 1, 10)) from registrations r join events e on e.id = r.event_id
      where r.participant_id = p.id and r.deleted is null and e.deleted is null and r.status in ('registered', 'attended')) as last_day
  from participants p`

/** Everyone, by name; `search` matches name, address or phone. */
export const listParticipants = (search = ''): ParticipantRecord[] => {
  const term = `%${search.trim().replace(/[%_]/g, '')}%`

  return db()
    .query(
      `${PARTICIPANT} where (p.first_name || ' ' || p.last_name) like ? or p.email like ? or p.phone like ? order by p.first_name collate nocase, p.last_name collate nocase`,
    )
    .all(term, term, term) as ParticipantRecord[]
}

export const participantById = (id: string): ParticipantRecord | null => db().query(`${PARTICIPANT} where p.id = ?`).get(id) as ParticipantRecord | null

/** False when the address already belongs to someone else. */
export const updateParticipant = (id: string, person: Person): boolean => {
  if (db().query('select 1 from participants where email = ? and id <> ?').get(person.email, id)) return false

  db()
    .query('update participants set first_name = ?, last_name = ?, email = ?, phone = ?, updated_at = ? where id = ?')
    .run(person.firstName, person.lastName, person.email, person.phone, nowIso(), id)

  return true
}

/** Removes a person and every registration of theirs. */
export const deleteParticipant = (id: string): void => {
  db().query('delete from participants where id = ?').run(id)
}

/** A person's registrations with their evenings, newest first. */
export const registrationsOfParticipant = (participantId: string): Array<{ registration: RegistrationRecord; event: EventRecord }> =>
  (db().query(`${REGISTRATION} and r.participant_id = ?`).all(participantId) as RegistrationRecord[])
    .flatMap((registration) => {
      const event = eventById(registration.event_id)

      return event ? [{ registration, event }] : []
    })
    .toSorted((a, b) => b.event.event_date.localeCompare(a.event.event_date))

/* ── Voices ───────────────────────────────────────────────────────────────── */

/** Published voices, newest first. */
export const publishedTestimonials = (limit = 200): TestimonialDTO[] =>
  (
    db()
      .query(
        'select quote, author_name, role from testimonials where deleted is null and is_published = 1 order by sort_order, coalesce(published_at, created_at) desc limit ?',
      )
      .all(limit) as Array<{ quote: string; author_name: string; role: string }>
  ).map((row) => ({ quote: row.quote, author: row.author_name.trim() || null, role: row.role.trim() || null }))

/** Every voice for the back office: the waiting ones first, then newest first. */
export const listTestimonials = (): TestimonialRecord[] =>
  db()
    .query(
      'select id, quote, author_name, role, is_published, published_at, created_at from testimonials where deleted is null order by is_published, created_at desc',
    )
    .all() as TestimonialRecord[]

export const createTestimonial = (input: { quote: string; name: string; role: string }, published = false): string => {
  const id = newId()
  const now = nowIso()

  db()
    .query('insert into testimonials (id, quote, author_name, role, is_published, published_at, created_at, updated_at) values (?, ?, ?, ?, ?, ?, ?, ?)')
    .run(id, input.quote, input.name, input.role, Number(published), published ? now : null, now, now)

  return id
}

export const updateTestimonial = (id: string, input: { quote: string; name: string; role: string }): void => {
  db().query('update testimonials set quote = ?, author_name = ?, role = ?, updated_at = ? where id = ?').run(input.quote, input.name, input.role, nowIso(), id)
}

export const setTestimonialPublished = (id: string, published: boolean): void => {
  const now = nowIso()

  db()
    .query(
      'update testimonials set is_published = ?, published_at = case when ? = 1 then coalesce(published_at, ?) else published_at end, updated_at = ? where id = ?',
    )
    .run(Number(published), Number(published), now, now, id)
}

export const deleteTestimonial = (id: string): void => {
  db().query('delete from testimonials where id = ?').run(id)
}

/* ── Messages to an evening ───────────────────────────────────────────────── */

export const logEventMessage = (eventId: string, message: { subject: string; body: string; recipients: number; failed: number }): void => {
  db()
    .query('insert into event_messages (id, event_id, subject, body, recipients, failed, sent_at) values (?, ?, ?, ?, ?, ?, ?)')
    .run(newId(), eventId, message.subject, message.body, message.recipients, message.failed, nowIso())
}

export const messagesOf = (eventId: string): EventMessageRecord[] =>
  db()
    .query('select id, subject, body, recipients, failed, sent_at from event_messages where event_id = ? order by sent_at desc')
    .all(eventId) as EventMessageRecord[]

/* ── Sessions and small state ─────────────────────────────────────────────── */

export const insertSession = (tokenHash: string, expiresAt: string): void => {
  db().query('delete from admin_sessions where expires_at < ?').run(nowIso())
  db().query('insert into admin_sessions (token_hash, expires_at, created_at) values (?, ?, ?)').run(tokenHash, expiresAt, nowIso())
}

export const sessionExists = (tokenHash: string): boolean =>
  !!db().query('select 1 from admin_sessions where token_hash = ? and expires_at > ?').get(tokenHash, nowIso())

export const deleteSession = (tokenHash: string): void => {
  db().query('delete from admin_sessions where token_hash = ?').run(tokenHash)
}

export const getMeta = (key: string): string | null => (db().query('select value from meta where key = ?').get(key) as { value: string } | null)?.value ?? null

export const setMeta = (key: string, value: string): void => {
  db().query('insert into meta (key, value) values (?, ?) on conflict (key) do update set value = excluded.value').run(key, value)
}

/** Whether the database answers a real read (the health probe). */
export const databaseAnswers = (): boolean => {
  try {
    listEvents({ limit: 1 })

    return true
  } catch (err) {
    // eslint-disable-next-line no-console
    console.error('[health] database unavailable', String(err))

    return false
  }
}

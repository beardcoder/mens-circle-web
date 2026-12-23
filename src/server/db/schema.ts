import { eq, type SQL, sql } from 'drizzle-orm'
import { index, integer, real, type SQLiteColumn, sqliteTable, text, uniqueIndex } from 'drizzle-orm/sqlite-core'

export const nowIso = (): string => new Date().toISOString()

const id = () =>
  text('id')
    .primaryKey()
    .$defaultFn(() => crypto.randomUUID())

const created_at = () => text('created_at').notNull().$defaultFn(nowIso)
const updated_at = () => text('updated_at').notNull().$defaultFn(nowIso).$onUpdateFn(nowIso)

const REGISTRATION_STATUSES = ['registered', 'cancelled'] as const

export const events = sqliteTable(
  'events',
  {
    id: id(),
    title: text('title').notNull(),
    slug: text('slug').notNull(),
    description: text('description').notNull().default(''),
    event_date: text('event_date').notNull(),
    start_time: text('start_time').notNull().default(''),
    end_time: text('end_time').notNull().default(''),
    location: text('location').notNull().default(''),
    location_details: text('location_details').notNull().default(''),
    street: text('street').notNull().default(''),
    postal_code: text('postal_code').notNull().default(''),
    city: text('city').notNull().default(''),
    latitude: real('latitude'),
    longitude: real('longitude'),
    max_participants: integer('max_participants').notNull().default(8),
    cost_basis: text('cost_basis').notNull().default(''),
    is_published: integer('is_published', { mode: 'boolean' }).notNull().default(false),
    created_at: created_at(),
    updated_at: updated_at(),
  },
  (t) => [uniqueIndex('idx_events_slug').on(t.slug), index('idx_events_date').on(t.event_date)],
)

export const participants = sqliteTable(
  'participants',
  {
    id: id(),
    first_name: text('first_name').notNull().default(''),
    last_name: text('last_name').notNull().default(''),
    email: text('email').notNull(),
    phone: text('phone').notNull().default(''),
    created_at: created_at(),
    updated_at: updated_at(),
  },
  (t) => [uniqueIndex('idx_participants_email').on(t.email)],
)

export const registrations = sqliteTable(
  'registrations',
  {
    id: id(),
    participant_id: text('participant_id')
      .notNull()
      .references(() => participants.id, { onDelete: 'cascade' }),
    event_id: text('event_id')
      .notNull()
      .references(() => events.id, { onDelete: 'cascade' }),
    status: text('status', { enum: REGISTRATION_STATUSES }).notNull(),
    registered_at: text('registered_at'),
    cancelled_at: text('cancelled_at'),
    confirmation_sent_at: text('confirmation_sent_at'),
    reminder_sent_at: text('reminder_sent_at'),
    note: text('note').notNull().default(''),
    created_at: created_at(),
    updated_at: updated_at(),
  },
  (t) => [uniqueIndex('idx_registrations_participant_event').on(t.participant_id, t.event_id), index('idx_registrations_event').on(t.event_id)],
)

export const seatHeld = eq(registrations.status, 'registered')

export const byName = (column: SQLiteColumn): SQL => sql`${column} collate nocase`

export const testimonials = sqliteTable('testimonials', {
  id: id(),
  quote: text('quote').notNull(),
  author_name: text('author_name').notNull().default(''),
  role: text('role').notNull().default(''),
  is_published: integer('is_published', { mode: 'boolean' }).notNull().default(false),
  published_at: text('published_at'),
  sort_order: integer('sort_order').notNull().default(0),
  created_at: created_at(),
  updated_at: updated_at(),
})

export const eventMessages = sqliteTable(
  'event_messages',
  {
    id: id(),
    event_id: text('event_id')
      .notNull()
      .references(() => events.id, { onDelete: 'cascade' }),
    subject: text('subject').notNull(),
    body: text('body').notNull(),
    recipients: integer('recipients').notNull().default(0),
    failed: integer('failed').notNull().default(0),
    sent_at: text('sent_at').notNull().$defaultFn(nowIso),
  },
  (t) => [index('idx_event_messages_event').on(t.event_id)],
)

export const meta = sqliteTable('meta', {
  key: text('key').primaryKey(),
  value: text('value').notNull(),
})

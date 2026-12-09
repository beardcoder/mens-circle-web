/** The host creates or edits an evening. Its address (slug) is set once on creation and never changes, so links in mails keep working. */
import { eq } from 'drizzle-orm'

import type { EventInput } from '@features/events/validation'
import { db } from '@server/db/client'
import { events } from '@server/db/schema'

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
  const taken = (slug: string) => !!db().select({ id: events.id }).from(events).where(eq(events.slug, slug)).get()
  let slug = base

  for (let n = 2; taken(slug); n++) slug = `${base}-${n}`

  return slug
}

/** Returns the new evening's id. */
export const createEvent = (input: EventInput): string =>
  db()
    .insert(events)
    .values({ ...input, slug: freeSlug(input.title, input.event_date) })
    .returning({ id: events.id })
    .get().id

export const updateEvent = (id: string, input: EventInput): void => {
  db().update(events).set(input).where(eq(events.id, id)).run()
}

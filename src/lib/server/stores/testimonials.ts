/** The voices: sent through the public form (waiting) or typed in by the host. */
import { and, asc, desc, eq, isNull, sql } from 'drizzle-orm'

import type { TestimonialDTO } from '../../shared/dto'
import type { TestimonialRecord } from '../../shared/records'
import { db } from '../db'
import { nowIso, testimonials } from '../schema'

export interface VoiceInput {
  quote: string
  name: string
  role: string
}

const visible = isNull(testimonials.deleted)

export const testimonialStore = {
  /** Published voices, newest first, as the public pages show them. */
  published(limit = 200): TestimonialDTO[] {
    return db()
      .select({ quote: testimonials.quote, author_name: testimonials.author_name, role: testimonials.role })
      .from(testimonials)
      .where(and(visible, eq(testimonials.is_published, true)))
      .orderBy(asc(testimonials.sort_order), desc(sql`coalesce(${testimonials.published_at}, ${testimonials.created_at})`))
      .limit(limit)
      .all()
      .map((row) => ({ quote: row.quote, author: row.author_name.trim() || null, role: row.role.trim() || null }))
  },

  /** Every voice for the back office: the waiting ones first, then newest first. */
  list(): TestimonialRecord[] {
    return db()
      .select({
        id: testimonials.id,
        quote: testimonials.quote,
        author_name: testimonials.author_name,
        role: testimonials.role,
        is_published: testimonials.is_published,
        published_at: testimonials.published_at,
        created_at: testimonials.created_at,
      })
      .from(testimonials)
      .where(visible)
      .orderBy(asc(testimonials.is_published), desc(testimonials.created_at))
      .all()
  },

  create(input: VoiceInput, published = false): string {
    return db()
      .insert(testimonials)
      .values({ quote: input.quote, author_name: input.name, role: input.role, is_published: published, published_at: published ? nowIso() : null })
      .returning({ id: testimonials.id })
      .get().id
  },

  update(id: string, input: VoiceInput): void {
    db().update(testimonials).set({ quote: input.quote, author_name: input.name, role: input.role }).where(eq(testimonials.id, id)).run()
  },

  /** Publishing keeps the first day it went public. */
  setPublished(id: string, published: boolean): void {
    db()
      .update(testimonials)
      .set({ is_published: published, ...(published ? { published_at: sql`coalesce(${testimonials.published_at}, ${nowIso()})` } : {}) })
      .where(eq(testimonials.id, id))
      .run()
  },

  remove(id: string): void {
    db().delete(testimonials).where(eq(testimonials.id, id)).run()
  },
}

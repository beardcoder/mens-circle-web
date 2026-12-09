/* eslint-disable no-console */
/** The voices: sent through the public form (waiting for the host) or typed in by the host (public at once). */
import type { z } from 'astro/zod'
import { and, asc, count, desc, eq, isNull, sql } from 'drizzle-orm'

import type { TestimonialDTO, voiceFields } from '@features/testimonials/validation'
import { db } from '@server/db/client'
import { nowIso, testimonials } from '@server/db/schema'

export interface TestimonialRecord {
  id: string
  quote: string
  author_name: string
  role: string
  is_published: boolean
  published_at: string | null
  created_at: string
}

const visible = isNull(testimonials.deleted)

/** Published voices in curated order, newest first, as the public pages show them. */
const listPublishedTestimonials = (limit = 200): TestimonialDTO[] =>
  db()
    .select({ quote: testimonials.quote, author_name: testimonials.author_name, role: testimonials.role })
    .from(testimonials)
    .where(and(visible, eq(testimonials.is_published, true)))
    .orderBy(asc(testimonials.sort_order), desc(sql`coalesce(${testimonials.published_at}, ${testimonials.created_at})`))
    .limit(limit)
    .all()
    .map((row) => ({ quote: row.quote, author: row.author_name.trim() || null, role: row.role.trim() || null }))

/** The public read: null when the voices cannot be read (the page then renders without them and is not cached). */
export const readPublishedTestimonials = (): TestimonialDTO[] | null => {
  try {
    return listPublishedTestimonials()
  } catch (err) {
    console.error('[testimonials] read failed', String(err))

    return null
  }
}

/** Every voice for the back office: the waiting ones first, then newest first. */
export const listTestimonials = (): TestimonialRecord[] =>
  db()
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

/** Voices waiting for the host. */
export const countWaitingTestimonials = (): number =>
  db()
    .select({ n: count() })
    .from(testimonials)
    .where(and(visible, eq(testimonials.is_published, false)))
    .get()?.n ?? 0

/** A voice as the host's form (`voiceFields`) gives it; the visitor's form is mapped onto it. */
export type VoiceInput = z.output<typeof voiceFields>

const insert = (input: VoiceInput, published: boolean): void => {
  db()
    .insert(testimonials)
    .values({ quote: input.quote, author_name: input.name, role: input.role, is_published: published, published_at: published ? nowIso() : null })
    .run()
}

/** From the public form: stored unpublished until the host publishes it. */
export const submitTestimonial = (input: VoiceInput): void => insert(input, false)

/** Typed in by the host: public at once. */
export const addTestimonial = (input: VoiceInput): void => insert(input, true)

export const updateTestimonial = (id: string, input: VoiceInput): void => {
  db().update(testimonials).set({ quote: input.quote, author_name: input.name, role: input.role }).where(eq(testimonials.id, id)).run()
}

/** Publishing keeps the first day it went public. */
export const setTestimonialPublished = (id: string, published: boolean): void => {
  db()
    .update(testimonials)
    .set({ is_published: published, ...(published ? { published_at: sql`coalesce(${testimonials.published_at}, ${nowIso()})` } : {}) })
    .where(eq(testimonials.id, id))
    .run()
}

export const deleteTestimonial = (id: string): void => {
  db().delete(testimonials).where(eq(testimonials.id, id)).run()
}

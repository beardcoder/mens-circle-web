/** Writing voices: a visitor's waits for the host; the host's own is public at once. */
import { eq, sql } from 'drizzle-orm'

import { db } from '@server/db/client'
import { nowIso, testimonials } from '@server/db/schema'

export interface VoiceInput {
  quote: string
  name: string
  role: string
}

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

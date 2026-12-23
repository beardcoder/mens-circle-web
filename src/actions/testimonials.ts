import { eq, sql } from 'drizzle-orm'
import { z } from 'zod'

import { id, privacy, required, text, website } from './fields'
import { db } from '@server/db/client'
import { nowIso, testimonials } from '@server/db/schema'

import { done } from './guards'

export const submissionFields = z.object({
  quote: required(1000, 'Bitte schreib ein paar Sätze über deinen Abend.')
    .min(10, { error: 'Dein Text braucht mindestens 10 Zeichen.' })
    .max(1000, { error: 'Bitte kürze deinen Text auf maximal 1000 Zeichen.' }),
  author_name: text(255),
  role: text(255),
  privacy,
  website,
})

export const voiceFields = z.object({
  quote: required(1000, 'Der Text braucht ein paar Sätze.').min(10, { error: 'Der Text braucht mindestens 10 Zeichen.' }),
  name: text(100),
  role: text(100),
})

export const voiceChange = voiceFields.extend({ id })

const SUBMITTED = 'Danke, dein Text ist angekommen. Ich lese ihn, bevor er auf der Website erscheint.'

const insert = (voice: z.output<typeof voiceFields>, published: boolean): void => {
  db()
    .insert(testimonials)
    .values({ quote: voice.quote, author_name: voice.name, role: voice.role, is_published: published, published_at: published ? nowIso() : null })
    .run()
}

const setPublished = (voiceId: string, published: boolean): void => {
  db()
    .update(testimonials)
    .set({ is_published: published, ...(published ? { published_at: sql`coalesce(${testimonials.published_at}, ${nowIso()})` } : {}) })
    .where(eq(testimonials.id, voiceId))
    .run()
}

const VOICES = '/admin/stimmen'

const onVoice =
  (change: (voiceId: string) => void, ok: string) =>
  (voiceId: string): { to: string } => {
    change(voiceId)

    return done(VOICES, ok)
  }

export const testimonial = {
  submit(input: z.output<typeof submissionFields>) {
    if (input.website?.trim()) return { message: SUBMITTED }

    insert({ quote: input.quote, name: input.author_name, role: input.role }, false)

    return { message: SUBMITTED }
  },

  create(voice: z.output<typeof voiceFields>) {
    insert(voice, true)

    return done(VOICES, 'saved')
  },

  update({ id: voiceId, ...voice }: z.output<typeof voiceChange>) {
    db().update(testimonials).set({ quote: voice.quote, author_name: voice.name, role: voice.role }).where(eq(testimonials.id, voiceId)).run()

    return done(VOICES, 'saved')
  },

  publish: onVoice((voiceId) => setPublished(voiceId, true), 'published-voice'),

  unpublish: onVoice((voiceId) => setPublished(voiceId, false), 'saved'),

  remove: onVoice((voiceId) => db().delete(testimonials).where(eq(testimonials.id, voiceId)).run(), 'deleted'),
}

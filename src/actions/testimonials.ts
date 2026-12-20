/** Voices (`testimonial.*`): sent by a visitor (waiting for the host), or typed in by the host (public at once). */
import { eq, sql } from 'drizzle-orm'
import { z } from 'zod'

import type { Handler } from '../http/route'
import { id, privacy, required, text, website } from '@lib/fields'
import { db } from '@server/db/client'
import { nowIso, testimonials } from '@server/db/schema'

import { byId, type Done, host, visitor } from './guards'

const submissionFields = z.object({
  quote: required(1000, 'Bitte schreib ein paar Sätze über deinen Abend.')
    .min(10, { error: 'Dein Text braucht mindestens 10 Zeichen.' })
    .max(1000, { error: 'Bitte kürze deinen Text auf maximal 1000 Zeichen.' }),
  author_name: text(255),
  role: text(255),
  privacy,
  website,
})

const voiceFields = z.object({
  quote: required(1000, 'Der Text braucht ein paar Sätze.').min(10, { error: 'Der Text braucht mindestens 10 Zeichen.' }),
  name: text(100),
  role: text(100),
})

const SUBMITTED = 'Danke, dein Text ist angekommen. Ich lese ihn, bevor er auf der Website erscheint.'

const insert = (voice: z.output<typeof voiceFields>, published: boolean): void => {
  db()
    .insert(testimonials)
    .values({ quote: voice.quote, author_name: voice.name, role: voice.role, is_published: published, published_at: published ? nowIso() : null })
    .run()
}

/** Publishing keeps the first day it went public. */
const setPublished = (voiceId: string, published: boolean): void => {
  db()
    .update(testimonials)
    .set({ is_published: published, ...(published ? { published_at: sql`coalesce(${testimonials.published_at}, ${nowIso()})` } : {}) })
    .where(eq(testimonials.id, voiceId))
    .run()
}

const toVoices = (ok: string): Done => ({ to: '/admin/stimmen', ok })

/** A host action on one voice that only names it; back to the voices with the note `ok`. */
const onVoice = (write: (voiceId: string) => void, ok: string): Handler =>
  byId((voiceId) => {
    write(voiceId)

    return toVoices(ok)
  })

export const testimonial = {
  /* ── The visitor ─────────────────────────────────────────────────────────── */

  /** Stored unpublished: the voice appears once the host publishes it. */
  submit: visitor({
    input: submissionFields,
    key: 'testimonial',
    maxPerHour: 3,
    fakeSuccess: () => SUBMITTED,
    run: async (input) => {
      insert({ quote: input.quote, name: input.author_name, role: input.role }, false)

      return SUBMITTED
    },
  }),

  /* ── The host ────────────────────────────────────────────────────────────── */

  create: host(voiceFields, (voice) => {
    insert(voice, true)

    return toVoices('saved')
  }),

  update: host(voiceFields.extend({ id }), ({ id: voiceId, ...voice }) => {
    db().update(testimonials).set({ quote: voice.quote, author_name: voice.name, role: voice.role }).where(eq(testimonials.id, voiceId)).run()

    return toVoices('saved')
  }),

  publish: onVoice((voiceId) => setPublished(voiceId, true), 'published-voice'),

  unpublish: onVoice((voiceId) => setPublished(voiceId, false), 'saved'),

  remove: onVoice((voiceId) => db().delete(testimonials).where(eq(testimonials.id, voiceId)).run(), 'deleted'),
}

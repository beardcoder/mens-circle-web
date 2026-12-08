/**
 * Voices (`actions.testimonial.*`): sent by a visitor, published by the host.
 *
 * Writes: testimonialStore (create, update, setPublished, remove). Reads: nothing
 * else; the public pages read `testimonialStore.published` through content.ts.
 */
import { defineAction } from 'astro:actions'
import { z } from 'astro/zod'

import { id } from '@lib/server/forms/fields'
import { submissionFields, voiceFields } from '@lib/server/forms/testimonials'
import { testimonialStore } from '@lib/server/stores'

import { type Done, host, visitor } from './guards'

const SUBMITTED = 'Danke, dein Text ist angekommen. Ich lese ihn, bevor er auf der Website erscheint.'

const toVoices = (ok: string): Done => ({ to: '/admin/stimmen', ok })

const ref = z.object({ id })

export const testimonial = {
  /* ── The visitor ─────────────────────────────────────────────────────────── */

  /** Stored unpublished: the voice appears once the host publishes it. */
  submit: defineAction({
    accept: 'form',
    input: submissionFields,
    handler: visitor({
      key: 'testimonial',
      maxPerHour: 3,
      fakeSuccess: () => SUBMITTED,
      run: async (input) => {
        testimonialStore.create({ quote: input.quote, name: input.author_name, role: input.role })

        return SUBMITTED
      },
    }),
  }),

  /* ── The host ────────────────────────────────────────────────────────────── */

  /** Typed in by the host: public at once. */
  create: defineAction({
    accept: 'form',
    input: voiceFields,
    handler: host((fields) => {
      testimonialStore.create(fields, true)

      return toVoices('saved')
    }),
  }),

  update: defineAction({
    accept: 'form',
    input: voiceFields.extend({ id }),
    handler: host(({ id: voiceId, ...fields }) => {
      testimonialStore.update(voiceId, fields)

      return toVoices('saved')
    }),
  }),

  publish: defineAction({
    accept: 'form',
    input: ref,
    handler: host(({ id: voiceId }) => {
      testimonialStore.setPublished(voiceId, true)

      return toVoices('published-voice')
    }),
  }),

  unpublish: defineAction({
    accept: 'form',
    input: ref,
    handler: host(({ id: voiceId }) => {
      testimonialStore.setPublished(voiceId, false)

      return toVoices('saved')
    }),
  }),

  remove: defineAction({
    accept: 'form',
    input: ref,
    handler: host(({ id: voiceId }) => {
      testimonialStore.remove(voiceId)

      return toVoices('deleted')
    }),
  }),
}

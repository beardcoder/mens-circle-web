/** Voices (`actions.testimonial.*`): sent by a visitor, published by the host. */
import { defineAction } from 'astro:actions'

import { addTestimonial, deleteTestimonial, setTestimonialPublished, submitTestimonial, updateTestimonial } from '@features/testimonials/server'
import { submissionFields, voiceFields } from '@features/testimonials/validation'
import { id } from '@lib/fields'

import { type Done, host, ref, visitor } from './guards'

const SUBMITTED = 'Danke, dein Text ist angekommen. Ich lese ihn, bevor er auf der Website erscheint.'

const toVoices = (ok: string): Done => ({ to: '/admin/stimmen', ok })

/** A host action on one voice that only names it; back to the voices with the note `ok`. */
const onVoice = (write: (voiceId: string) => void, ok: string) =>
  defineAction({
    accept: 'form',
    input: ref,
    handler: host(({ id: voiceId }) => {
      write(voiceId)

      return toVoices(ok)
    }),
  })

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
        submitTestimonial({ quote: input.quote, name: input.author_name, role: input.role })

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
      addTestimonial(fields)

      return toVoices('saved')
    }),
  }),

  update: defineAction({
    accept: 'form',
    input: voiceFields.extend({ id }),
    handler: host(({ id: voiceId, ...fields }) => {
      updateTestimonial(voiceId, fields)

      return toVoices('saved')
    }),
  }),

  publish: onVoice((voiceId) => setTestimonialPublished(voiceId, true), 'published-voice'),

  unpublish: onVoice((voiceId) => setTestimonialPublished(voiceId, false), 'saved'),

  remove: onVoice(deleteTestimonial, 'deleted'),
}

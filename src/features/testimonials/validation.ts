/** Voices: sent by a visitor (`testimonial.submit`), typed in or corrected by the host. */
import { z } from 'astro/zod'

import { privacy, required, text, website } from '@lib/fields'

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

/** A voice as the public pages show it. */
export interface TestimonialDTO {
  quote: string
  author: string | null
  role: string | null
}

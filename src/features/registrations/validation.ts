/** The public sign-up for an evening (`registration.register`). */
import { z } from 'astro/zod'

import { privacy, required, visitorEmail, website } from '@lib/fields'

export const signUpFields = z.object({
  event_id: required(100, 'Bitte wähle einen Termin aus.'),
  first_name: required(100, 'Bitte gib deinen Vornamen an.'),
  last_name: required(100, 'Bitte gib deinen Nachnamen an.'),
  email: visitorEmail,
  phone_number: z.string().trim().nullish(),
  privacy,
  website,
})

/** The host's message to everyone on an evening's list (`message.send`). */
import { z } from 'astro/zod'

import { id, required } from '@lib/fields'

export const messageFields = z.object({
  event: id,
  subject: required(150, 'Die Nachricht braucht einen Betreff.'),
  body: required(5000, 'Die Nachricht braucht einen Text.'),
})

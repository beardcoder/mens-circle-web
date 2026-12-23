import { ref } from '@actions/fields'
import { createHandlers, form } from '@actions/guards'
import { registration } from '@actions/registrations'

export const POST = createHandlers(form(ref), async (c) => c.json(await registration.resend(c.req.valid('form').id)))

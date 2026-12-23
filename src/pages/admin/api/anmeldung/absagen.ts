import { ref } from '@actions/fields'
import { createHandlers, form } from '@actions/guards'
import { registration } from '@actions/registrations'

export const POST = createHandlers(form(ref), (c) => c.json(registration.cancel(c.req.valid('form').id)))

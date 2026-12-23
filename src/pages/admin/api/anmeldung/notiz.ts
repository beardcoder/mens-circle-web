import { createHandlers, form } from '@actions/guards'
import { noteFields, registration } from '@actions/registrations'

export const POST = createHandlers(form(noteFields), (c) => c.json(registration.note(c.req.valid('form'))))

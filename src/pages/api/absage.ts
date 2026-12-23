import { createHandlers, form, limit } from '@actions/guards'
import { cancelFields, registration } from '@actions/registrations'

export const POST = createHandlers(limit('cancel', 10), form(cancelFields), async (c) => c.json(await registration.cancelByLink(c.req.valid('form'))))

import { createHandlers, form, limit } from '@actions/guards'
import { registration, signUpFields } from '@actions/registrations'

export const POST = createHandlers(limit('event-register', 5), form(signUpFields), async (c) => c.json(await registration.register(c.req.valid('form'))))

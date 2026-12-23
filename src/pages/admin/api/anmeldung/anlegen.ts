import { createHandlers, form } from '@actions/guards'
import { registration, seatFields } from '@actions/registrations'

export const POST = createHandlers(form(seatFields), async (c) => c.json(await registration.add(c.req.valid('form'))))

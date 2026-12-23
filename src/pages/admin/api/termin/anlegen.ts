import { event, eventFields } from '@actions/events'
import { createHandlers, form } from '@actions/guards'

export const POST = createHandlers(form(eventFields), (c) => c.json(event.create(c.req.valid('form'))))

import { event, eventChange } from '@actions/events'
import { createHandlers, form } from '@actions/guards'

export const POST = createHandlers(form(eventChange), (c) => c.json(event.update(c.req.valid('form'))))

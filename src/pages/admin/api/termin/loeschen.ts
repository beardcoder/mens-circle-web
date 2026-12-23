import { event } from '@actions/events'
import { ref } from '@actions/fields'
import { createHandlers, form } from '@actions/guards'

export const POST = createHandlers(form(ref), (c) => c.json(event.remove(c.req.valid('form').id)))

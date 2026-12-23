import { ref } from '@actions/fields'
import { createHandlers, form } from '@actions/guards'
import { participant } from '@actions/participants'

export const POST = createHandlers(form(ref), (c) => c.json(participant.remove(c.req.valid('form').id)))

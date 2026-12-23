import { createHandlers, form } from '@actions/guards'
import { participant, personChange } from '@actions/participants'

export const POST = createHandlers(form(personChange), (c) => c.json(participant.update(c.req.valid('form'))))

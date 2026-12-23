import { createHandlers, form } from '@actions/guards'
import { message, messageFields } from '@actions/messages'

export const POST = createHandlers(form(messageFields), async (c) => c.json(await message.send(c.req.valid('form'))))

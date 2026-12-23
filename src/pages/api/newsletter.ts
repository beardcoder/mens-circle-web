import { createHandlers, form, limit } from '@actions/guards'
import { newsletter, subscribeFields } from '@actions/newsletter'

export const POST = createHandlers(limit('newsletter', 5), form(subscribeFields), async (c) => c.json(await newsletter.subscribe(c.req.valid('form'))))

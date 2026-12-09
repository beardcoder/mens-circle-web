/** Messages to an evening's list (`actions.message.*`), for the host. */
import { ActionError, defineAction } from 'astro:actions'

import { sendEventMessage } from '@features/messages/server/send-event-message'
import { messageFields } from '@features/messages/validation'

import { eventOf, toEvening } from './events'
import { host } from './guards'

export const message = {
  /** To everyone who holds a seat, each with their own cancel link. */
  send: defineAction({
    accept: 'form',
    input: messageFields,
    handler: host(async ({ event: eventId, subject, body }) => {
      const { sent, failed } = await sendEventMessage(eventOf(eventId), subject, body)

      if (sent + failed === 0) throw new ActionError({ code: 'CONFLICT', message: 'Für diesen Abend ist niemand angemeldet.' })

      if (failed > 0) throw new ActionError({ code: 'BAD_GATEWAY', message: `${failed} von ${sent + failed} E-Mails konnten nicht gesendet werden.` })

      return toEvening(eventId, `sent-${sent}`)
    }),
  }),
}

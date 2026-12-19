/** Messages to an evening's list (`message.*`), for the host. */
import { sendEventMessage } from '@features/messages/server'
import { messageFields } from '@features/messages/validation'
import { Refusal } from '@server/refusal'

import { eventOf, toEvening } from './events'
import { host } from './guards'

export const message = {
  /** To everyone who holds a seat, each with their own cancel link. */
  send: host(messageFields, async ({ event: eventId, subject, body }) => {
    const { sent, failed } = await sendEventMessage(eventOf(eventId), subject, body)

    if (sent + failed === 0) throw new Refusal('Für diesen Abend ist niemand angemeldet.', 409)

    if (failed > 0) throw new Refusal(`${failed} von ${sent + failed} E-Mails konnten nicht gesendet werden.`, 502)

    return toEvening(eventId, `sent-${sent}`)
  }),
}

/**
 * Messages to an evening's list (`message.*`), for the host: one mail to everyone who
 * holds a seat, each with their own cancel link, logged in `event_messages`.
 */
import { z } from 'zod'

import { id, required } from '@lib/fields'
import { personOf } from '@lib/registration'
import { cancelUrlFor } from '@server/cancel-link'
import { db } from '@server/db/client'
import { listSeatedRegistrations } from '@server/db/queries'
import { eventMessages } from '@server/db/schema'
import { eventMessage } from '@server/mail'
import { deliver } from '@server/mailer'
import { Refusal } from '@server/refusal'

import { eventOf, toEvening } from './events'
import { host } from './guards'

const messageFields = z.object({
  event: id,
  subject: required(150, 'Die Nachricht braucht einen Betreff.'),
  body: required(5000, 'Die Nachricht braucht einen Text.'),
})

export const message = {
  /** To everyone who holds a seat, each with their own cancel link. */
  send: host(messageFields, async ({ event: eventId, subject, body }) => {
    const evening = eventOf(eventId)
    let sent = 0
    let failed = 0

    for (const seat of listSeatedRegistrations(evening.id)) {
      const cancelUrl = evening.is_past ? '' : await cancelUrlFor(seat.id, evening.event_date)

      if (await deliver(eventMessage(evening, personOf(seat), subject, body, cancelUrl))) sent++
      else failed++
    }

    db().insert(eventMessages).values({ event_id: evening.id, subject, body, recipients: sent, failed }).run()

    if (sent + failed === 0) throw new Refusal('Für diesen Abend ist niemand angemeldet.', 409)

    if (failed > 0) throw new Refusal(`${failed} von ${sent + failed} E-Mails konnten nicht gesendet werden.`, 502)

    return toEvening(eventId, `sent-${sent}`)
  }),
}

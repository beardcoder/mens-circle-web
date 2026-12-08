/**
 * The host's message to an evening's list: one mail to everyone who holds a seat,
 * each with his own cancel link, logged in `messageStore`. Reads `eventStore` and
 * `registrationStore`.
 */
import { holdsASeat } from '../shared/event-row'
import { cancelUrlFor } from './cancel-token'
import { eventMessage } from './mail'
import { deliver } from './mailer'
import { personOf } from './registration'
import { eventStore, messageStore, registrationStore } from './stores'

/** The host's message to everyone who holds a seat; each mail carries the recipient's own cancel link. */
export async function sendEventMessage(eventId: string, subject: string, body: string): Promise<{ sent: number; failed: number }> {
  const event = eventStore.byId(eventId)

  if (!event) return { sent: 0, failed: 0 }

  let sent = 0
  let failed = 0

  for (const registration of registrationStore.ofEvent(eventId).filter((r) => holdsASeat(r.status))) {
    const cancelUrl = event.is_past ? '' : await cancelUrlFor(registration.id, event.event_date)

    if (await deliver(eventMessage(event, personOf(registration), subject, body, cancelUrl))) sent++
    else failed++
  }

  messageStore.log(eventId, { subject, body, recipients: sent, failed })

  return { sent, failed }
}

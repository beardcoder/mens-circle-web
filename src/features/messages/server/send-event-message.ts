/**
 * The host's message to an evening's list: one mail to everyone who holds a seat,
 * each with their own cancel link, logged in `event_messages`.
 */
import type { EventRecord } from '@features/events/event'
import { cancelUrlFor } from '@features/registrations/server/cancel-link'
import { listSeatedRegistrations } from '@features/registrations/server/queries'
import { personOf } from '@features/registrations/registration'
import { db } from '@server/db/client'
import { eventMessages } from '@server/db/schema'
import { eventMessage } from '@server/mail'
import { deliver } from '@server/mailer'

export async function sendEventMessage(event: EventRecord, subject: string, body: string): Promise<{ sent: number; failed: number }> {
  let sent = 0
  let failed = 0

  for (const registration of listSeatedRegistrations(event.id)) {
    const cancelUrl = event.is_past ? '' : await cancelUrlFor(registration.id, event.event_date)

    if (await deliver(eventMessage(event, personOf(registration), subject, body, cancelUrl))) sent++
    else failed++
  }

  db().insert(eventMessages).values({ event_id: event.id, subject, body, recipients: sent, failed }).run()

  return { sent, failed }
}

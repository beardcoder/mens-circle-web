/**
 * The host's message to an evening's list: one mail to everyone who holds a seat,
 * each with their own cancel link, logged in `event_messages`.
 */
import { desc, eq } from 'drizzle-orm'

import type { EventRecord } from '@features/events/event'
import { personOf } from '@features/registrations/registration'
import { cancelUrlFor, listSeatedRegistrations } from '@features/registrations/server'
import { db } from '@server/db/client'
import { eventMessages } from '@server/db/schema'
import { eventMessage } from '@server/mail'
import { deliver } from '@server/mailer'

export interface EventMessageRecord {
  id: string
  subject: string
  body: string
  recipients: number
  failed: number
  sent_at: string
}

/** Newest first. */
export const listMessages = (eventId: string): EventMessageRecord[] =>
  db()
    .select({
      id: eventMessages.id,
      subject: eventMessages.subject,
      body: eventMessages.body,
      recipients: eventMessages.recipients,
      failed: eventMessages.failed,
      sent_at: eventMessages.sent_at,
    })
    .from(eventMessages)
    .where(eq(eventMessages.event_id, eventId))
    .orderBy(desc(eventMessages.sent_at))
    .all()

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

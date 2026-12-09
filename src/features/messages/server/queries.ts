/** The host's messages to an evening's list, as sent. */
import { desc, eq } from 'drizzle-orm'

import { db } from '@server/db/client'
import { eventMessages } from '@server/db/schema'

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

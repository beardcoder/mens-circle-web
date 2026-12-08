/** The host's messages to an evening's list, as sent. */
import { desc, eq } from 'drizzle-orm'

import type { EventMessageRecord } from '../../shared/records'
import { db } from '../db'
import { eventMessages } from '../schema'

export const messageStore = {
  log(event_id: string, message: { subject: string; body: string; recipients: number; failed: number }): void {
    db()
      .insert(eventMessages)
      .values({ event_id, ...message })
      .run()
  },

  /** Newest first. */
  ofEvent(eventId: string): EventMessageRecord[] {
    return db()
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
  },
}

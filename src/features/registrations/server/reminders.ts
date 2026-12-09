/** The reminder pass (the scheduler runs it every quarter hour; `reminder-window.ts` decides who is due). */
import { eq } from 'drizzle-orm'

import { listEvents } from '@features/events/server/queries'
import { personOf } from '@features/registrations/registration'
import { db } from '@server/db/client'
import { registrations } from '@server/db/schema'
import { eventReminder } from '@server/mail'
import { deliver } from '@server/mailer'

import { candidateDays, reminderDue } from '../reminder-window'
import { cancelUrlFor } from './cancel-link'
import { listSeatedRegistrations } from './queries'

/** One idempotent pass: every seat of a published event in its reminder window that has none yet. */
export async function sendDueReminders(now: Date = new Date()): Promise<number> {
  const { from, to } = candidateDays(now)
  let sent = 0

  for (const event of listEvents({ from, before: to, published: true })) {
    const kind = reminderDue(event.event_date, event.start_time, now)

    if (!kind) continue

    for (const registration of listSeatedRegistrations(event.id).filter((r) => !r.reminder_sent_at)) {
      const cancelUrl = await cancelUrlFor(registration.id, event.event_date)

      if (!(await deliver(eventReminder(event, personOf(registration), kind === 'today', cancelUrl)))) continue

      db().update(registrations).set({ reminder_sent_at: now.toISOString() }).where(eq(registrations.id, registration.id)).run()
      sent++
    }
  }

  return sent
}

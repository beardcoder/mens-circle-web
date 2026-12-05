/* eslint-disable no-console */
/**
 * What the site does with registrations outside a request: the reminder pass
 * (reminder-window.ts decides who is due) and the deletion of old registrations.
 * scheduler.ts runs both.
 */
import { holdsASeat } from '../shared/event-row'
import { addDays, todayBerlin } from '../shared/time'
import { cancelUrlFor } from './cancel-token'
import { config } from './config'
import { eventReminder } from './mail'
import { deliver } from './mailer'
import { candidateDays, reminderDue } from './reminder-window'
import { deleteRegistrationsBefore, listEvents, registrationsOf, stampRegistration } from './store'

/** One idempotent pass: every seat of a published event in its reminder window that has none yet. */
export async function runReminders(now: Date = new Date()): Promise<number> {
  const { from, to } = candidateDays(now)
  let sent = 0

  for (const event of listEvents({ from, before: to, published: true })) {
    const kind = reminderDue(event.event_date, event.start_time, now)

    if (!kind) continue

    for (const registration of registrationsOf(event.id)) {
      if (!holdsASeat(registration.status) || registration.reminder_sent_at) continue

      const cancelUrl = await cancelUrlFor(registration.id, event.event_date)
      const person = { firstName: registration.first_name, lastName: registration.last_name, email: registration.email, phone: registration.phone }

      if (!(await deliver(eventReminder(event, person, kind === 'today', cancelUrl)))) continue

      stampRegistration(registration.id, 'reminder_sent_at', now.toISOString())
      sent++
    }
  }

  return sent
}

/**
 * Data minimisation: `RETENTION_DAYS` after an event's day its registrations are
 * deleted, and with them every person who is on no other list. Voices carry no
 * address at all.
 */
export function runRetention(now: Date = new Date(), days = config.RETENTION_DAYS): number {
  const done = deleteRegistrationsBefore(addDays(todayBerlin(now), -days))

  console.info('[retention]', JSON.stringify({ registrations: done }))

  return done
}

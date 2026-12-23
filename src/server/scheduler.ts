/* eslint-disable no-console */
import { eq, inArray, lt, sql } from 'drizzle-orm'

import { candidateDays, reminderDue } from '@lib/registration'
import { addDays, berlinClock, todayBerlin } from '@lib/time'
import { cancelUrlFor } from '@server/cancel-link'
import { config } from '@server/config'
import { db } from '@server/db/client'
import { deleteUnlistedParticipants, listEvents, listSeatedRegistrations } from '@server/db/queries'
import { events, meta, registrations } from '@server/db/schema'
import { eventReminder } from '@server/mail/event-reminder'
import { deliver } from '@server/mailer'

export async function sendDueReminders(now: Date = new Date()): Promise<number> {
  const { from, to } = candidateDays(now)
  let sent = 0

  for (const event of listEvents({ from, before: to, published: true })) {
    const kind = reminderDue(event.event_date, event.start_time, now)

    if (!kind) continue

    for (const seat of listSeatedRegistrations(event.id).filter((r) => !r.reminder_sent_at)) {
      const cancelUrl = await cancelUrlFor(seat.id, event.event_date)

      if (!(await deliver(eventReminder(event, seat, kind === 'today', cancelUrl)))) continue

      db().update(registrations).set({ reminder_sent_at: now.toISOString() }).where(eq(registrations.id, seat.id)).run()
      sent++
    }
  }

  return sent
}

export function deleteOldRegistrations(now: Date = new Date(), days = config.RETENTION_DAYS): number {
  const day = addDays(todayBerlin(now), -days)
  const before = db()
    .select({ id: events.id })
    .from(events)
    .where(lt(sql`substr(${events.event_date}, 1, 10)`, day))
  const removed = db().delete(registrations).where(inArray(registrations.event_id, before)).returning({ id: registrations.id }).all().length

  deleteUnlistedParticipants()
  console.info('[retention]', JSON.stringify({ registrations: removed }))

  return removed
}

const TICK_MS = 15 * 60_000
const RETENTION_FROM = 3 * 60
const RETENTION_KEY = 'retention_day'

const lastRetentionDay = (): string | null => db().select({ value: meta.value }).from(meta).where(eq(meta.key, RETENTION_KEY)).get()?.value ?? null

const noteRetentionDay = (value: string): void => {
  db().insert(meta).values({ key: RETENTION_KEY, value }).onConflictDoUpdate({ target: meta.key, set: { value } }).run()
}

const tick = async (): Promise<void> => {
  try {
    await sendDueReminders()

    const { day, minutes } = berlinClock()

    if (minutes >= RETENTION_FROM && lastRetentionDay() !== day) {
      deleteOldRegistrations()
      noteRetentionDay(day)
    }
  } catch (err) {
    console.error('[scheduler] pass failed', String(err))
  }
}

export const startScheduler = (): void => {
  setTimeout(() => void tick(), 20_000).unref()
  setInterval(() => void tick(), TICK_MS).unref()
}

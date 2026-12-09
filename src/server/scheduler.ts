/* eslint-disable no-console */
/**
 * The site's clock, in process: every quarter hour the reminder pass, and once a
 * Berlin day (from 03:00) the deletion of old registrations. Started by the
 * middleware on the first request the server renders (the health probe sees to that
 * within seconds); a second start is a no-op. More than one replica would send
 * reminders twice, one more reason for a single process.
 */
import { eq } from 'drizzle-orm'

import { deleteOldRegistrations } from '@features/registrations/server/delete-old-registrations'
import { sendDueReminders } from '@features/registrations/server/reminders'
import { berlinClock } from '@lib/time'
import { db } from '@server/db/client'
import { meta } from '@server/db/schema'

const TICK_MS = 15 * 60_000
const RETENTION_FROM = 3 * 60
const RETENTION_KEY = 'retention_day'

/** The Berlin day the retention last ran (`meta`), so a restart does not run it twice a day. */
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

const state = globalThis as { __mensCircleScheduler?: boolean }

export const startScheduler = (): void => {
  if (state.__mensCircleScheduler) return

  state.__mensCircleScheduler = true
  // Timers never keep the process alive on their own.
  setTimeout(() => void tick(), 20_000).unref()
  setInterval(() => void tick(), TICK_MS).unref()
}

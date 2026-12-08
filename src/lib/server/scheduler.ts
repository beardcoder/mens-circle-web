/* eslint-disable no-console */
/**
 * The site's clock, in process: every quarter hour the reminder pass, and once a
 * Berlin day (from 03:00) the deletion of old registrations. Started by the
 * middleware on the first request the server renders (the health probe sees to that
 * within seconds); a second start is a no-op. More than one replica would send
 * reminders twice, one more reason for a single process.
 */
import { berlinClock } from '../shared/time'
import { metaStore } from './stores'
import { runReminders, runRetention } from './tasks'

const TICK_MS = 15 * 60_000
const RETENTION_FROM = 3 * 60
const RETENTION_KEY = 'retention_day'

const tick = async (): Promise<void> => {
  try {
    await runReminders()

    const { day, minutes } = berlinClock()

    if (minutes >= RETENTION_FROM && metaStore.get(RETENTION_KEY) !== day) {
      runRetention()
      metaStore.set(RETENTION_KEY, day)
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

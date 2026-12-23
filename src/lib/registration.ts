import { addDays, berlinClock, eventDay, parseClockTime } from '@lib/time'

export const holdsASeat = (status: string): boolean => status === 'registered'

export interface RegistrationRecord {
  id: string
  event_id: string
  participant_id: string
  status: 'registered' | 'cancelled'
  first_name: string
  last_name: string
  email: string
  phone: string
  note: string
  registered_at: string | null
  cancelled_at: string | null
  confirmation_sent_at: string | null
  reminder_sent_at: string | null
  created_at: string
}

export type Person = Pick<RegistrationRecord, 'first_name' | 'last_name' | 'email' | 'phone'>

const EVENING_FROM = 18 * 60
const EVENING_UNTIL = 22 * 60
const MORNING_FROM = 10 * 60

type ReminderKind = 'tomorrow' | 'today'

export const reminderDue = (eventDate: string, startTime: string, now: Date): ReminderKind | null => {
  const day = eventDay(eventDate)

  if (!day) return null

  const clock = berlinClock(now)

  if (clock.day === addDays(day, -1)) {
    return clock.minutes >= EVENING_FROM && clock.minutes < EVENING_UNTIL ? 'tomorrow' : null
  }

  if (clock.day === day) {
    const start = parseClockTime(startTime) ?? 24 * 60

    return clock.minutes >= MORNING_FROM && clock.minutes < start ? 'today' : null
  }

  return null
}

export const candidateDays = (now: Date): { from: string; to: string } => {
  const today = berlinClock(now).day

  return { from: today, to: addDays(today, 2) }
}

export const DEFAULT_RETENTION_DAYS = 30

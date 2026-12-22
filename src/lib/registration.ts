/**
 * A registration as the back office shows it and when it holds a seat, when a reminder
 * is due, and how long the data stays. Pure, so components and pages may share it.
 */
import { addDays, berlinClock, eventDay, parseClockTime } from '@lib/time'

/** Whether a registration still holds its seat (`seatHeld` in `server/db/schema.ts` in SQL). */
export const holdsASeat = (status: string): boolean => status === 'registered'

/** A registration with the person behind it. */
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

/** A person as the forms, the seat and the mails take them: a registration is one too. */
export type Person = Pick<RegistrationRecord, 'first_name' | 'last_name' | 'email' | 'phone'>

/**
 * When a reminder may go out, in Berlin wall-clock time: the evening before the
 * event (18:00–22:00, "morgen") or, for whoever was not reached then, the morning of
 * the day itself from 10:00 until the start ("heute"). Outside both windows nothing
 * is sent, so nobody gets a mail at night. One reminder per registration: the
 * caller stamps `reminder_sent_at` and never sends again.
 */
const EVENING_FROM = 18 * 60
const EVENING_UNTIL = 22 * 60
const MORNING_FROM = 10 * 60

type ReminderKind = 'tomorrow' | 'today'

/** Which reminder an event on `eventDate` is due for at `now`, if any. */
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

/** The calendar days whose events may be due at `now`: today and tomorrow in Berlin. */
export const candidateDays = (now: Date): { from: string; to: string } => {
  const today = berlinClock(now).day

  return { from: today, to: addDays(today, 2) }
}

/**
 * Days after an event until its participants' data is deleted (`deleteOldRegistrations`,
 * run by server/scheduler.ts). The privacy policy prints this number, so
 * `RETENTION_DAYS` may only lower it.
 */
export const DEFAULT_RETENTION_DAYS = 30

/** A registration as the back office shows it, and when it holds a seat. Pure, so components may share it. */
import type { Person } from '@features/participants/validation'

export type RegistrationStatus = 'registered' | 'cancelled' | 'waitlist' | 'attended'

/** Statuses that hold a seat; `attended` and `waitlist` only exist in rows of the first database. */
export const SEAT_STATUSES: readonly RegistrationStatus[] = ['registered', 'attended']

/** Whether a registration still holds its seat. */
export const holdsASeat = (status: string): boolean => (SEAT_STATUSES as readonly string[]).includes(status)

/** A registration with the person behind it. */
export interface RegistrationRecord {
  id: string
  event_id: string
  participant_id: string
  status: RegistrationStatus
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

/** The person behind a registration, as the mails address them. */
export const personOf = (registration: RegistrationRecord): Person => ({
  firstName: registration.first_name,
  lastName: registration.last_name,
  email: registration.email,
  phone: registration.phone,
})

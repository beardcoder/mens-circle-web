/** The rows the back office shows, as the stores (`lib/server/stores`) select them; types only, so components may share them. */
import type { RegistrationStatus } from './event-row'

export interface Person {
  firstName: string
  lastName: string
  email: string
  phone: string
}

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

export interface ParticipantRecord {
  id: string
  first_name: string
  last_name: string
  email: string
  phone: string
  created_at: string
  /** Evenings with a seat, among those still stored. */
  evenings: number
  /** The day of the latest evening with a seat, or null. */
  last_day: string | null
}

export interface TestimonialRecord {
  id: string
  quote: string
  author_name: string
  role: string
  is_published: boolean
  published_at: string | null
  created_at: string
}

export interface EventMessageRecord {
  id: string
  subject: string
  body: string
  recipients: number
  failed: number
  sent_at: string
}

/**
 * Taking a seat on an evening: the visitor's sign-up and the host seating someone by
 * hand share one rule (one seat per address and evening, counted and inserted in one
 * transaction), and the confirmation mail. A mail that fails is logged and never
 * undoes the seat.
 */
import { and, eq } from 'drizzle-orm'

import { type EventRecord } from '@features/events/event'
import { findEvent } from '@features/events/server/queries'
import type { Person } from '@features/participants/validation'
import { holdsASeat, personOf, type RegistrationRecord } from '@features/registrations/registration'
import { db } from '@server/db/client'
import { nowIso, participants, registrations } from '@server/db/schema'
import { adminNotification, registrationConfirmation } from '@server/mail'
import { deliver } from '@server/mailer'
import { Refusal } from '@server/refusal'

import { cancelUrlFor } from './cancel-link'
import { findRegistration } from './queries'

type Seat = { ok: true; registration: RegistrationRecord; seatsTaken: number } | { ok: false; reason: 'duplicate' | 'full' }

/**
 * Takes a seat, in one transaction: the count and the insert cannot be parted by
 * another sign-up. The person is created or brought up to date with what was typed;
 * a cancelled registration of theirs is taken up again (one row per person and
 * evening). `overbook` lets the host seat someone on a full evening.
 */
const takeSeat = (event: EventRecord, typed: Person, overbook: boolean): Seat => {
  const person = { ...typed, email: typed.email.trim().toLowerCase() }

  return db().transaction(
    (tx): Seat => {
      // Counted again inside the transaction: the caller's copy may be stale.
      const current = findEvent(event.id)

      if (!current) return { ok: false, reason: 'full' }

      const existing = tx
        .select({ id: registrations.id, status: registrations.status, deleted: registrations.deleted })
        .from(registrations)
        .innerJoin(participants, eq(participants.id, registrations.participant_id))
        .where(and(eq(participants.email, person.email), eq(registrations.event_id, event.id)))
        .get()

      if (existing && !existing.deleted && holdsASeat(existing.status)) return { ok: false, reason: 'duplicate' }

      if (current.is_full && !overbook) return { ok: false, reason: 'full' }

      const { id: participantId } = tx
        .insert(participants)
        .values({ first_name: person.firstName, last_name: person.lastName, email: person.email, phone: person.phone })
        .onConflictDoUpdate({
          target: participants.email,
          set: { first_name: person.firstName, last_name: person.lastName, ...(person.phone ? { phone: person.phone } : {}), updated_at: nowIso() },
        })
        .returning({ id: participants.id })
        .get()

      const seat = {
        status: 'registered',
        registered_at: nowIso(),
        cancelled_at: null,
        confirmation_sent_at: null,
        reminder_sent_at: null,
        deleted: null,
      } as const

      if (existing) tx.update(registrations).set(seat).where(eq(registrations.id, existing.id)).run()

      const id =
        existing?.id ??
        tx
          .insert(registrations)
          .values({ ...seat, participant_id: participantId, event_id: event.id })
          .returning({ id: registrations.id })
          .get().id

      return { ok: true, registration: findRegistration(id)!, seatsTaken: current.seats_taken + 1 }
    },
    { behavior: 'immediate' },
  )
}

export const confirmationMessage = (firstName: string): string => `Dein Platz ist reserviert, ${firstName}. Die Bestätigung kommt per E-Mail.`

/** Sends the confirmation with the calendar and cancel links; stamps the registration when it left. */
export const sendConfirmation = async (event: EventRecord, registration: RegistrationRecord): Promise<boolean> => {
  const cancelUrl = await cancelUrlFor(registration.id, event.event_date)
  const sent = await deliver(registrationConfirmation(event, personOf(registration), cancelUrl))

  if (sent) db().update(registrations).set({ confirmation_sent_at: nowIso() }).where(eq(registrations.id, registration.id)).run()

  return sent
}

/** A visitor's sign-up: a published, upcoming evening with a free seat, one seat per address. Refusals are worded for the visitor. */
export const registerForEvent = async (eventId: string, person: Person): Promise<string> => {
  const event = findEvent(eventId)

  if (!event?.is_published) throw new Refusal('Diesen Termin konnte ich nicht finden.', 404)

  if (event.is_past) throw new Refusal('Dieser Termin ist vorbei. Schau bei den kommenden Treffen nach einem freien Platz.', 410)

  const seat = takeSeat(event, person, false)

  if (!seat.ok) {
    throw new Refusal(seat.reason === 'duplicate' ? 'Du bist für diesen Termin bereits angemeldet.' : 'Für diesen Termin sind alle Plätze vergeben.', 409)
  }

  await sendConfirmation(event, seat.registration)
  await deliver(adminNotification(event, personOf(seat.registration), seat.seatsTaken))

  return confirmationMessage(seat.registration.first_name)
}

/** The host seats someone by hand, also on a full evening; `notify` sends the confirmation as for a sign-up. */
export const seatByHand = async (event: EventRecord, person: Person, notify: boolean): Promise<'seated' | 'duplicate'> => {
  const seat = takeSeat(event, person, true)

  if (!seat.ok) return 'duplicate'

  if (notify) await sendConfirmation(event, seat.registration)

  return 'seated'
}

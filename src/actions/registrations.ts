import { and, eq, sql } from 'drizzle-orm'
import { z } from 'zod'

import type { EventRecord } from '@lib/event'
import { checkbox, id, privacy, ref, required, text, visitorEmail, website } from './fields'
import { holdsASeat, type Person, type RegistrationRecord } from '@lib/registration'
import { cancelUrlFor, readCancelToken } from '@server/cancel-link'
import { db } from '@server/db/client'
import { deleteUnlistedParticipants, findEvent, findRegistration } from '@server/db/queries'
import { nowIso, participants, registrations } from '@server/db/schema'
import { adminNotification } from '@server/mail/admin-notification'
import { registrationConfirmation } from '@server/mail/registration-confirmation'
import { deliver } from '@server/mailer'

import { eveningPage, eventOf } from './events'
import { done, gone, refuse } from './guards'
import { personFields } from './participants'

export const signUpFields = z.object({
  event_id: required(100, 'Bitte wähle einen Termin aus.'),
  first_name: required(100, 'Bitte gib deinen Vornamen an.'),
  last_name: required(100, 'Bitte gib deinen Nachnamen an.'),
  email: visitorEmail,
  phone_number: z.string().trim().optional(),
  privacy,
  website,
})

export const cancelFields = z.object({ token: z.string().optional() })

export const seatFields = personFields.extend({ event: id, notify: checkbox })

export const noteFields = ref.extend({ note: text(1000) })

type Seat = { ok: true; registration: RegistrationRecord; seatsTaken: number } | { ok: false; reason: 'duplicate' | 'full' }

const takeSeat = (event: EventRecord, person: Person, overbook: boolean): Seat =>
  db().transaction(
    (tx): Seat => {
      const current = findEvent(event.id)

      if (!current) return { ok: false, reason: 'full' }

      const existing = tx
        .select({ status: registrations.status })
        .from(registrations)
        .innerJoin(participants, eq(participants.id, registrations.participant_id))
        .where(and(eq(participants.email, person.email), eq(registrations.event_id, event.id)))
        .get()

      if (existing && holdsASeat(existing.status)) return { ok: false, reason: 'duplicate' }

      if (current.is_full && !overbook) return { ok: false, reason: 'full' }

      const { id: participantId } = tx
        .insert(participants)
        .values(person)
        .onConflictDoUpdate({
          target: participants.email,
          set: { first_name: person.first_name, last_name: person.last_name, ...(person.phone ? { phone: person.phone } : {}), updated_at: nowIso() },
        })
        .returning({ id: participants.id })
        .get()

      const seat = {
        status: 'registered',
        registered_at: nowIso(),
        cancelled_at: null,
        confirmation_sent_at: null,
        reminder_sent_at: null,
      } as const
      const { id: registrationId } = tx
        .insert(registrations)
        .values({ ...seat, participant_id: participantId, event_id: event.id })
        .onConflictDoUpdate({ target: [registrations.participant_id, registrations.event_id], set: seat })
        .returning({ id: registrations.id })
        .get()

      return { ok: true, registration: findRegistration(registrationId)!, seatsTaken: current.seats_taken + 1 }
    },
    { behavior: 'immediate' },
  )

const confirmationMessage = (firstName: string): string => `Dein Platz ist reserviert, ${firstName}. Die Bestätigung kommt per E-Mail.`

const sendConfirmation = async (event: EventRecord, registration: RegistrationRecord): Promise<boolean> => {
  const cancelUrl = await cancelUrlFor(registration.id, event.event_date)
  const sent = await deliver(registrationConfirmation(event, registration, cancelUrl))

  if (sent) db().update(registrations).set({ confirmation_sent_at: nowIso() }).where(eq(registrations.id, registration.id)).run()

  return sent
}

const registrationOf = (registrationId: string): RegistrationRecord => {
  const found = findRegistration(registrationId)

  if (!found) throw gone('Diese Anmeldung')

  return found
}

const onRegistration =
  (change: (registrationId: string) => void, ok: string) =>
  (registrationId: string): { to: string } => {
    const { event_id } = registrationOf(registrationId)

    change(registrationId)

    return done(eveningPage(event_id), ok)
  }

const cancelSeat = (registrationId: string): void => {
  db().update(registrations).set({ status: 'cancelled', cancelled_at: nowIso() }).where(eq(registrations.id, registrationId)).run()
}

export const registration = {
  async register(input: z.output<typeof signUpFields>) {
    if (input.website?.trim()) return { message: confirmationMessage(input.first_name) }

    const event = findEvent(input.event_id)

    if (!event?.is_published) throw refuse(404, 'Diesen Termin konnte ich nicht finden.')

    if (event.is_past) throw refuse(410, 'Dieser Termin ist vorbei. Schau bei den kommenden Treffen nach einem freien Platz.')

    const { first_name, last_name, email, phone_number: phone = '' } = input
    const seat = takeSeat(event, { first_name, last_name, email, phone }, false)

    if (!seat.ok) {
      throw refuse(409, seat.reason === 'duplicate' ? 'Du bist für diesen Termin bereits angemeldet.' : 'Für diesen Termin sind alle Plätze vergeben.')
    }

    await sendConfirmation(event, seat.registration)
    await deliver(adminNotification(event, seat.registration, seat.seatsTaken))

    return { message: confirmationMessage(seat.registration.first_name) }
  },

  async cancelByLink({ token }: z.output<typeof cancelFields>) {
    const registrationId = await readCancelToken(token)
    const found = registrationId ? findRegistration(registrationId) : null
    const page = `/anmeldung/absagen?token=${encodeURIComponent(token ?? '')}`

    if (!found || !holdsASeat(found.status)) return { to: page }

    cancelSeat(found.id)

    return { to: `${page}&abgesagt` }
  },

  async add({ event: eventId, notify, ...fields }: z.output<typeof seatFields>) {
    const evening = eventOf(eventId)
    const seat = takeSeat(evening, fields, true)

    if (!seat.ok) throw refuse(409, 'Diese Adresse ist für den Abend schon angemeldet.')

    if (notify) await sendConfirmation(evening, seat.registration)

    return done(eveningPage(eventId), 'seated')
  },

  cancel: onRegistration(cancelSeat, 'cancelled'),

  restore: onRegistration((registrationId) => {
    db()
      .update(registrations)
      .set({ status: 'registered', cancelled_at: null, registered_at: sql`coalesce(${registrations.registered_at}, ${nowIso()})` })
      .where(eq(registrations.id, registrationId))
      .run()
  }, 'restored'),

  note({ id: registrationId, note }: z.output<typeof noteFields>) {
    const { event_id } = registrationOf(registrationId)

    db().update(registrations).set({ note }).where(eq(registrations.id, registrationId)).run()

    return done(eveningPage(event_id), 'saved')
  },

  async resend(registrationId: string) {
    const found = registrationOf(registrationId)

    if (!(await sendConfirmation(eventOf(found.event_id), found))) {
      throw refuse(502, 'Die E-Mail konnte nicht gesendet werden. Sieh im Protokoll des Servers nach.')
    }

    return done(eveningPage(found.event_id), 'resent')
  },

  remove: onRegistration((registrationId) => {
    db().delete(registrations).where(eq(registrations.id, registrationId)).run()
    deleteUnlistedParticipants()
  }, 'deleted'),
}

/**
 * Registrations (`registration.*`): the visitor's sign-up and cancel link, and the
 * host's work on an evening's list. Taking a seat (the visitor's sign-up and the host
 * seating someone by hand share one rule: one seat per address and evening, counted and
 * inserted in one transaction). A mail that fails is logged and never undoes the seat.
 */
import { and, eq, sql } from 'drizzle-orm'
import { z } from 'zod'

import { purgePublicCache } from '../http/cache'
import { parseForm } from '../http/forms'
import type { Handler, RequestContext } from '../http/route'
import type { EventRecord } from '@lib/event'
import { id, privacy, required, visitorEmail, website } from '@lib/fields'
import { holdsASeat, type Person, personOf, type RegistrationRecord } from '@lib/registration'
import { cancelUrlFor, readCancelToken } from '@server/cancel-link'
import { db } from '@server/db/client'
import { deleteUnlistedParticipants, findEvent, findRegistration } from '@server/db/queries'
import { nowIso, participants, registrations } from '@server/db/schema'
import { adminNotification, registrationConfirmation } from '@server/mail'
import { deliver } from '@server/mailer'
import { Refusal } from '@server/refusal'

import { eventOf, toEvening } from './events'
import { byId, formOf, gone, host, rateLimited, ref, respond, visitor } from './guards'
import { personFields, toPerson } from './participants'

/** The public sign-up for an evening. */
const signUpFields = z.object({
  event_id: required(100, 'Bitte wähle einen Termin aus.'),
  first_name: required(100, 'Bitte gib deinen Vornamen an.'),
  last_name: required(100, 'Bitte gib deinen Nachnamen an.'),
  email: visitorEmail,
  phone_number: z.string().trim().nullish(),
  privacy,
  website,
})

const cancelFields = z.object({ token: z.string().nullish() })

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
        .select({ status: registrations.status })
        .from(registrations)
        .innerJoin(participants, eq(participants.id, registrations.participant_id))
        .where(and(eq(participants.email, person.email), eq(registrations.event_id, event.id)))
        .get()

      if (existing && holdsASeat(existing.status)) return { ok: false, reason: 'duplicate' }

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
}

const confirmationMessage = (firstName: string): string => `Dein Platz ist reserviert, ${firstName}. Die Bestätigung kommt per E-Mail.`

/** Sends the confirmation with the calendar and cancel links; stamps the registration when it left. */
const sendConfirmation = async (event: EventRecord, registration: RegistrationRecord): Promise<boolean> => {
  const cancelUrl = await cancelUrlFor(registration.id, event.event_date)
  const sent = await deliver(registrationConfirmation(event, personOf(registration), cancelUrl))

  if (sent) db().update(registrations).set({ confirmation_sent_at: nowIso() }).where(eq(registrations.id, registration.id)).run()

  return sent
}

/** The registration a form names, or a refusal when it is gone. */
const registrationOf = (registrationId: string): RegistrationRecord => {
  const found = findRegistration(registrationId)

  if (!found) throw gone('Diese Anmeldung')

  return found
}

/** A host action on one registration that only names it; back to its evening with the note `ok`. */
const onRegistration = (write: (registrationId: string) => void, ok: string): Handler =>
  byId((registrationId) => {
    const { event_id } = registrationOf(registrationId)

    write(registrationId)

    return toEvening(event_id, ok)
  })

/** Frees the seat; the row stays (cancelled). */
const cancelSeat = (registrationId: string): void => {
  db().update(registrations).set({ status: 'cancelled', cancelled_at: nowIso() }).where(eq(registrations.id, registrationId)).run()
}

export const registration = {
  /* ── The visitor ─────────────────────────────────────────────────────────── */

  /** The sign-up on an evening's page: a published, upcoming evening with a free seat, one seat per address. */
  register: visitor({
    input: signUpFields,
    key: 'event-register',
    maxPerHour: 5,
    changesPublicPages: true,
    fakeSuccess: (input) => confirmationMessage(input.first_name),
    run: async (input) => {
      const event = findEvent(input.event_id)

      if (!event?.is_published) throw new Refusal('Diesen Termin konnte ich nicht finden.', 404)

      if (event.is_past) throw new Refusal('Dieser Termin ist vorbei. Schau bei den kommenden Treffen nach einem freien Platz.', 410)

      const person = { firstName: input.first_name, lastName: input.last_name, email: input.email, phone: input.phone_number ?? '' }
      const seat = takeSeat(event, person, false)

      if (!seat.ok) {
        throw new Refusal(seat.reason === 'duplicate' ? 'Du bist für diesen Termin bereits angemeldet.' : 'Für diesen Termin sind alle Plätze vergeben.', 409)
      }

      await sendConfirmation(event, seat.registration)
      await deliver(adminNotification(event, personOf(seat.registration), seat.seatsTaken))

      return confirmationMessage(seat.registration.first_name)
    },
  }),

  /**
   * The button on `/anmeldung/absagen`: the signed token from the mail frees the seat
   * once. Back to the same page, which then says what came of it (`&abgesagt` after
   * this cancel, else what the link shows now).
   */
  cancelByLink: (ctx: RequestContext) =>
    respond(async () => {
      const { token } = parseForm(await formOf(ctx), cancelFields)

      rateLimited('cancel', 10, ctx)

      const registrationId = await readCancelToken(token)
      const found = registrationId ? findRegistration(registrationId) : null
      const page = `/anmeldung/absagen?token=${encodeURIComponent(token ?? '')}`

      if (!found || !holdsASeat(found.status)) return { to: page }

      cancelSeat(found.id)
      purgePublicCache()

      return { to: `${page}&abgesagt` }
    }),

  /* ── The host ────────────────────────────────────────────────────────────── */

  /** Seats someone by hand, also on a full evening; `notify` sends the confirmation as for a sign-up. */
  add: host(personFields.extend({ event: id, notify: z.boolean().default(false) }), async ({ event: eventId, notify, ...fields }) => {
    const evening = eventOf(eventId)
    const seat = takeSeat(evening, toPerson(fields), true)

    if (!seat.ok) throw new Refusal('Diese Adresse ist für den Abend schon angemeldet.', 409)

    if (notify) await sendConfirmation(evening, seat.registration)

    return toEvening(eventId, 'seated')
  }),

  cancel: onRegistration(cancelSeat, 'cancelled'),

  /** Seats the person again (the host may overbook). */
  restore: onRegistration((registrationId) => {
    db()
      .update(registrations)
      .set({ status: 'registered', cancelled_at: null, registered_at: sql`coalesce(${registrations.registered_at}, ${nowIso()})` })
      .where(eq(registrations.id, registrationId))
      .run()
  }, 'restored'),

  /** The host's private note on a registration. */
  note: host(ref.extend({ note: z.string().trim().max(1000).nullish() }), ({ id: registrationId, note }) => {
    const { event_id } = registrationOf(registrationId)

    db()
      .update(registrations)
      .set({ note: note ?? '' })
      .where(eq(registrations.id, registrationId))
      .run()

    return toEvening(event_id, 'saved')
  }),

  /** Sends the confirmation again (and stamps it). */
  resend: byId(async (registrationId) => {
    const found = registrationOf(registrationId)

    if (!(await sendConfirmation(eventOf(found.event_id), found))) {
      throw new Refusal('Die E-Mail konnte nicht gesendet werden. Sieh im Protokoll des Servers nach.', 502)
    }

    return toEvening(found.event_id, 'resent')
  }),

  /** Gone for good, without a word to them (cancelling is enough to free the seat); a person on no other list goes with it. */
  remove: onRegistration((registrationId) => {
    db().delete(registrations).where(eq(registrations.id, registrationId)).run()
    deleteUnlistedParticipants()
  }, 'deleted'),
}

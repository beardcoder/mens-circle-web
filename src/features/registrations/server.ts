/* eslint-disable no-console */
/**
 * An evening's list: one row per person and evening, with the person behind it. Taking
 * a seat (the visitor's sign-up and the host seating someone by hand share one rule:
 * one seat per address and evening, counted and inserted in one transaction), freeing
 * it (by the signed link in every participant mail, or by the host), the reminders and
 * the retention. A mail that fails is logged and never undoes the seat.
 */
import { and, desc, eq, getTableColumns, inArray, isNull, lt, sql } from 'drizzle-orm'

import { type EventRecord, eventFromRow } from '@features/events/event'
import { findEvent, listEvents } from '@features/events/server'
import { deleteUnlistedParticipants } from '@features/participants/server'
import type { Person } from '@features/participants/validation'
import { candidateDays, holdsASeat, personOf, type RegistrationRecord, reminderDue } from '@features/registrations/registration'
import { addDays, eventDay, todayBerlin } from '@lib/time'
import { config } from '@server/config'
import { db } from '@server/db/client'
import { byName, events, nowIso, participants, registrations, seatHeld } from '@server/db/schema'
import { adminNotification, eventReminder, registrationConfirmation } from '@server/mail'
import { deliver } from '@server/mailer'
import { Refusal } from '@server/refusal'

const visible = isNull(registrations.deleted)

const columns = {
  id: registrations.id,
  event_id: registrations.event_id,
  participant_id: registrations.participant_id,
  status: registrations.status,
  note: registrations.note,
  registered_at: registrations.registered_at,
  cancelled_at: registrations.cancelled_at,
  confirmation_sent_at: registrations.confirmation_sent_at,
  reminder_sent_at: registrations.reminder_sent_at,
  created_at: registrations.created_at,
  first_name: participants.first_name,
  last_name: participants.last_name,
  email: participants.email,
  phone: participants.phone,
}

const select = () => db().select(columns).from(registrations).innerJoin(participants, eq(participants.id, registrations.participant_id))

export const findRegistration = (id: string): RegistrationRecord | null =>
  select()
    .where(and(visible, eq(registrations.id, id)))
    .get() ?? null

/** Everyone on an evening's list: seats first, then by name. */
export const listRegistrations = (eventId: string): RegistrationRecord[] =>
  select()
    .where(and(visible, eq(registrations.event_id, eventId)))
    .orderBy(desc(eq(registrations.status, 'registered')), byName(participants.first_name), byName(participants.last_name))
    .all()

/** Everyone who holds a seat on an evening, by name. */
export const listSeatedRegistrations = (eventId: string): RegistrationRecord[] =>
  select()
    .where(and(seatHeld, eq(registrations.event_id, eventId)))
    .orderBy(byName(participants.first_name), byName(participants.last_name))
    .all()

/** A person's registrations with their evenings, newest evening first (seat counts are not read here). */
export const listRegistrationsOfParticipant = (participantId: string): Array<{ registration: RegistrationRecord; event: EventRecord }> =>
  db()
    .select({ registration: columns, event: getTableColumns(events) })
    .from(registrations)
    .innerJoin(participants, eq(participants.id, registrations.participant_id))
    .innerJoin(events, and(eq(events.id, registrations.event_id), isNull(events.deleted)))
    .where(and(visible, eq(registrations.participant_id, participantId)))
    .orderBy(desc(events.event_date))
    .all()
    .map(({ registration, event }) => ({ registration, event: eventFromRow(event) }))

/*
 * The signed cancel link: an HMAC token (`<base64url JSON>.<base64url HMAC>`, keyed with
 * `CANCEL_LINK_SECRET`), bound to one registration and a purpose, valid until the end
 * of the event's day. Without a secret of ≥ 32 characters nothing is signed or trusted.
 */

const PURPOSE = 'cancel'
/** Grace after the event day ends (Berlin is at most two hours ahead of UTC). */
const GRACE_MS = 2 * 3_600_000

const encoder = new TextEncoder()
const base64url = (bytes: Uint8Array): string => Buffer.from(bytes).toString('base64url')
const fromBase64url = (s: string): Uint8Array<ArrayBuffer> => Uint8Array.from(Buffer.from(s, 'base64url'))

const secretConfigured = (): boolean => config.CANCEL_LINK_SECRET.length >= 32

let key: Promise<CryptoKey> | null = null
const hmacKey = () =>
  (key ??= crypto.subtle.importKey('raw', encoder.encode(config.CANCEL_LINK_SECRET), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign', 'verify']))

/** The link's expiry: the end of the event's calendar day. */
const expiresAt = (eventDate: string): number => {
  const day = eventDay(eventDate)

  return day ? Date.parse(`${addDays(day, 1)}T00:00:00Z`) + GRACE_MS : 0
}

/** A token for one registration, or null once the evening is over or without a secret (the mails then say "write to us"). */
const signCancelToken = async (registrationId: string, eventDate: string): Promise<string | null> => {
  const exp = expiresAt(eventDate)

  if (!secretConfigured() || exp <= Date.now()) return null

  const payload = base64url(encoder.encode(JSON.stringify({ p: PURPOSE, r: registrationId, exp })))
  const sig = await crypto.subtle.sign('HMAC', await hmacKey(), encoder.encode(payload))

  return `${payload}.${base64url(new Uint8Array(sig))}`
}

/** The registration id a valid, unexpired cancel token names, else null. `subtle.verify` compares in constant time. */
const readCancelToken = async (token: string | null | undefined): Promise<string | null> => {
  const [payload, sig] = token?.split('.') ?? []

  if (!secretConfigured() || !payload || !sig) return null

  try {
    if (!(await crypto.subtle.verify('HMAC', await hmacKey(), fromBase64url(sig), encoder.encode(payload)))) return null

    const data = JSON.parse(new TextDecoder().decode(fromBase64url(payload))) as { p?: unknown; r?: unknown; exp?: unknown }

    return data.p === PURPOSE && typeof data.r === 'string' && typeof data.exp === 'number' && data.exp > Date.now() ? data.r : null
  } catch {
    return null
  }
}

/** The absolute URL of the cancel page for one registration, or '' when no link can be signed. */
export const cancelUrlFor = async (registrationId: string, eventDate: string): Promise<string> => {
  const token = await signCancelToken(registrationId, eventDate)

  return token ? `${config.APP_URL}/anmeldung/absagen?token=${encodeURIComponent(token)}` : ''
}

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
      const { id } = tx
        .insert(registrations)
        .values({ ...seat, participant_id: participantId, event_id: event.id })
        .onConflictDoUpdate({ target: [registrations.participant_id, registrations.event_id], set: seat })
        .returning({ id: registrations.id })
        .get()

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

/** Frees the seat; the row stays (cancelled). */
export const cancelRegistration = (id: string): void => {
  db().update(registrations).set({ status: 'cancelled', cancelled_at: nowIso() }).where(eq(registrations.id, id)).run()
}

/** Seats the person again (the host may overbook). */
export const restoreRegistration = (id: string): void => {
  db()
    .update(registrations)
    .set({ status: 'registered', cancelled_at: null, registered_at: sql`coalesce(${registrations.registered_at}, ${nowIso()})` })
    .where(eq(registrations.id, id))
    .run()
}

/** What a cancel link names, for the cancel page: null when the token, the registration or its evening is gone. */
export const findCancellation = async (token: string): Promise<{ firstName: string; cancelled: boolean; event: EventRecord } | null> => {
  const id = await readCancelToken(token)
  const registration = id ? findRegistration(id) : null
  const event = registration ? findEvent(registration.event_id) : null

  return registration && event ? { firstName: registration.first_name, cancelled: !holdsASeat(registration.status), event } : null
}

/** The signed link from a participant mail: frees the seat once. */
export const cancelByLink = async (token: string): Promise<'cancelled' | 'already' | 'invalid'> => {
  const id = await readCancelToken(token)
  const registration = id ? findRegistration(id) : null

  if (!registration) return 'invalid'

  if (!holdsASeat(registration.status)) return 'already'

  cancelRegistration(registration.id)

  return 'cancelled'
}

/** The host's private note on a registration. */
export const noteRegistration = (id: string, note: string): void => {
  db().update(registrations).set({ note }).where(eq(registrations.id, id)).run()
}

/** Gone for good; a person on no other list goes with it. */
export const deleteRegistration = (id: string): void => {
  db().delete(registrations).where(eq(registrations.id, id)).run()
  deleteUnlistedParticipants()
}

/** The reminder pass, every quarter hour (the scheduler): every seat of a published event in its reminder window that has none yet. Idempotent. */
export async function sendDueReminders(now: Date = new Date()): Promise<number> {
  const { from, to } = candidateDays(now)
  let sent = 0

  for (const event of listEvents({ from, before: to, published: true })) {
    const kind = reminderDue(event.event_date, event.start_time, now)

    if (!kind) continue

    for (const registration of listSeatedRegistrations(event.id).filter((r) => !r.reminder_sent_at)) {
      const cancelUrl = await cancelUrlFor(registration.id, event.event_date)

      if (!(await deliver(eventReminder(event, personOf(registration), kind === 'today', cancelUrl)))) continue

      db().update(registrations).set({ reminder_sent_at: now.toISOString() }).where(eq(registrations.id, registration.id)).run()
      sent++
    }
  }

  return sent
}

/**
 * Data minimisation, once a Berlin day (the scheduler): `RETENTION_DAYS` after an
 * event's day its registrations are deleted, and with them every person who is on no
 * other list. Voices carry no address at all. Returns how many registrations went.
 */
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

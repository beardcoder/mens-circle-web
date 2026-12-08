/** Who is on an evening's list: one row per person and evening, with the person behind it. */
import { and, desc, eq, inArray, isNull, lt, sql } from 'drizzle-orm'

import { type EventRecord, SEAT_STATUSES } from '../../shared/event-row'
import type { Person, RegistrationRecord } from '../../shared/records'
import { db } from '../db'
import { events, nowIso, participants, registrations } from '../schema'
import { byName } from './conditions'
import { eventStore } from './events'
import { participantStore } from './participants'

export type SeatResult = { ok: true; registration: RegistrationRecord; seatsTaken: number } | { ok: false; reason: 'duplicate' | 'full' }

const select = () =>
  db()
    .select({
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
    })
    .from(registrations)
    .innerJoin(participants, eq(participants.id, registrations.participant_id))

const visible = isNull(registrations.deleted)

export const registrationStore = {
  byId(id: string): RegistrationRecord | null {
    return (
      select()
        .where(and(visible, eq(registrations.id, id)))
        .get() ?? null
    )
  },

  /** Everyone on an evening's list: seats first, then by name. */
  ofEvent(eventId: string): RegistrationRecord[] {
    return select()
      .where(and(visible, eq(registrations.event_id, eventId)))
      .orderBy(desc(inArray(registrations.status, SEAT_STATUSES)), byName(participants.first_name), byName(participants.last_name))
      .all()
  },

  /** A person's registrations with their evenings, newest first. */
  ofParticipant(participantId: string): Array<{ registration: RegistrationRecord; event: EventRecord }> {
    return select()
      .where(and(visible, eq(registrations.participant_id, participantId)))
      .all()
      .flatMap((registration) => {
        const event = eventStore.byId(registration.event_id)

        return event ? [{ registration, event }] : []
      })
      .toSorted((a, b) => b.event.event_date.localeCompare(a.event.event_date))
  },

  /**
   * Takes a seat, in one transaction: the count and the insert cannot be parted by
   * another sign-up. The person is created or brought up to date with what was typed;
   * a cancelled registration of theirs is taken up again (one row per person and
   * evening). `overbook` lets the host seat someone on a full evening.
   */
  takeSeat(eventId: string, person: Person, options: { overbook?: boolean } = {}): SeatResult {
    return db().transaction(
      (tx): SeatResult => {
        const event = eventStore.byId(eventId)

        if (!event) return { ok: false, reason: 'full' }

        const existing = tx
          .select({ id: registrations.id, status: registrations.status, deleted: registrations.deleted })
          .from(registrations)
          .innerJoin(participants, eq(participants.id, registrations.participant_id))
          .where(and(eq(participants.email, person.email), eq(registrations.event_id, eventId)))
          .get()

        if (existing && !existing.deleted && SEAT_STATUSES.includes(existing.status)) return { ok: false, reason: 'duplicate' }

        if (event.is_full && !options.overbook) return { ok: false, reason: 'full' }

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
            .values({ ...seat, participant_id: participantId, event_id: eventId })
            .returning({ id: registrations.id })
            .get().id

        return { ok: true, registration: registrationStore.byId(id)!, seatsTaken: event.seats_taken + 1 }
      },
      { behavior: 'immediate' },
    )
  },

  /** Cancels (frees the seat) or reinstates a registration. */
  setStatus(id: string, status: 'registered' | 'cancelled'): void {
    const now = nowIso()
    const change =
      status === 'cancelled'
        ? { status, cancelled_at: now }
        : { status, cancelled_at: null, registered_at: sql`coalesce(${registrations.registered_at}, ${now})` }

    db().update(registrations).set(change).where(eq(registrations.id, id)).run()
  },

  setNote(id: string, note: string): void {
    db().update(registrations).set({ note }).where(eq(registrations.id, id)).run()
  },

  /** Notes when a mail to the registration left. */
  stamp(id: string, column: 'confirmation_sent_at' | 'reminder_sent_at', at = nowIso()): void {
    db()
      .update(registrations)
      .set({ [column]: at })
      .where(eq(registrations.id, id))
      .run()
  },

  remove(id: string): void {
    db().delete(registrations).where(eq(registrations.id, id)).run()
    participantStore.removeUnlisted()
  },

  /** Deletes every registration of events before `day`, and people on no list; returns how many registrations. */
  removeBefore(day: string): number {
    const before = db()
      .select({ id: events.id })
      .from(events)
      .where(lt(sql`substr(${events.event_date}, 1, 10)`, day))
    const removed = db().delete(registrations).where(inArray(registrations.event_id, before)).returning({ id: registrations.id }).all()

    participantStore.removeUnlisted()

    return removed.length
  },
}

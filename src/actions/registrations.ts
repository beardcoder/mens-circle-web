/**
 * Registrations (`registration.*`): the visitor's sign-up and cancel link, and the
 * host's work on an evening's list. The rules live in `features/registrations`.
 */
import { z } from 'zod'

import type { Action } from '../http/app'
import { purgePublicCache } from '../http/cache'
import { parseForm } from '../http/forms'
import { personFields, toPerson } from '@features/participants/validation'
import type { RegistrationRecord } from '@features/registrations/registration'
import {
  cancelByLink,
  cancelRegistration,
  confirmationMessage,
  deleteRegistration,
  findRegistration,
  noteRegistration,
  registerForEvent,
  restoreRegistration,
  seatByHand,
  sendConfirmation,
} from '@features/registrations/server'
import { signUpFields } from '@features/registrations/validation'
import { id } from '@lib/fields'
import { Refusal } from '@server/refusal'

import { eventOf, toEvening } from './events'
import { byId, gone, host, rateLimited, ref, visitor } from './guards'

/** The registration a form names, or a refusal when it is gone. */
const registrationOf = (registrationId: string): RegistrationRecord => {
  const found = findRegistration(registrationId)

  if (!found) throw gone('Diese Anmeldung')

  return found
}

/** A host action on one registration that only names it; back to its evening with the note `ok`. */
const onRegistration = (write: (registrationId: string) => void, ok: string): Action =>
  byId((registrationId) => {
    const { event_id } = registrationOf(registrationId)

    write(registrationId)

    return toEvening(event_id, ok)
  })

const cancelFields = z.object({ token: z.string().nullish() })

export const registration = {
  /* ── The visitor ─────────────────────────────────────────────────────────── */

  /** The sign-up on an evening's page; refused when full, twice or past. Works without JavaScript. */
  register: visitor({
    input: signUpFields,
    key: 'event-register',
    maxPerHour: 5,
    changesPublicPages: true,
    fakeSuccess: (input) => confirmationMessage(input.first_name),
    run: (input) =>
      registerForEvent(input.event_id, { firstName: input.first_name, lastName: input.last_name, email: input.email, phone: input.phone_number ?? '' }),
  }),

  /** The button on `/anmeldung/absagen`: the signed token from the mail frees the seat once; answers `cancelled`, `already` or `invalid`. */
  cancelByLink: {
    async run(form, ctx) {
      const { token } = parseForm(form, cancelFields)

      rateLimited('cancel', 10, ctx)

      const result = await cancelByLink(token ?? '')

      if (result === 'cancelled') purgePublicCache()

      return { message: result }
    },
  } satisfies Action,

  /* ── The host ────────────────────────────────────────────────────────────── */

  /** Seats someone by hand, also on a full evening; `notify` sends the confirmation. */
  add: host(personFields.extend({ event: id, notify: z.boolean().default(false) }), async ({ event: eventId, notify, ...fields }) => {
    if ((await seatByHand(eventOf(eventId), toPerson(fields), notify)) === 'duplicate')
      throw new Refusal('Diese Adresse ist für den Abend schon angemeldet.', 409)

    return toEvening(eventId, 'seated')
  }),

  /** Frees the seat; the row stays (cancelled). */
  cancel: onRegistration(cancelRegistration, 'cancelled'),

  restore: onRegistration(restoreRegistration, 'restored'),

  /** The host's private note on a registration. */
  note: host(ref.extend({ note: z.string().trim().max(1000).nullish() }), ({ id: registrationId, note }) => {
    const { event_id } = registrationOf(registrationId)

    noteRegistration(registrationId, note ?? '')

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

  /** Gone for good, without a word to them; cancelling is enough to free the seat. */
  remove: onRegistration(deleteRegistration, 'deleted'),
}

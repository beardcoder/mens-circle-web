/**
 * Registrations (`actions.registration.*`): the visitor's sign-up and cancel link,
 * and the host's work on an evening's list.
 *
 * Writes: registrationStore (takeSeat, setStatus, setNote, stamp, remove), and
 * through takeSeat participantStore's row of the person. Reads: eventStore,
 * registrationStore. Sends the confirmation (and the host's note of a sign-up).
 */
import { ActionError, defineAction } from 'astro:actions'
import { z } from 'astro/zod'

import { id } from '@lib/server/forms/fields'
import { personFields, toPerson } from '@lib/server/forms/participants'
import { signUpFields } from '@lib/server/forms/registrations'
import { purgePublicCache } from '@lib/server/public-data'
import { cancelByToken, confirmationMessage, register, seatByHand, sendConfirmation } from '@lib/server/registration'
import { type RegistrationRecord, registrationStore } from '@lib/server/stores'

import { eventOf, toEvening } from './events'
import { host, rateLimited, visitor } from './guards'

/** The registration a form names, or a refusal when it is gone. */
const registrationOf = (registrationId: string): RegistrationRecord => {
  const found = registrationStore.byId(registrationId)

  if (!found) throw new ActionError({ code: 'NOT_FOUND', message: 'Diese Anmeldung gibt es nicht mehr.' })

  return found
}

const ref = z.object({ id })

export const registration = {
  /* ── The visitor ─────────────────────────────────────────────────────────── */

  /** The sign-up on an evening's page; refused when full, twice or past. Works without JavaScript. */
  register: defineAction({
    accept: 'form',
    input: signUpFields,
    handler: visitor({
      key: 'event-register',
      maxPerHour: 5,
      changesPublicPages: true,
      fakeSuccess: (input) => confirmationMessage(input.first_name),
      run: async (input) =>
        (
          await register({
            event_id: input.event_id,
            first_name: input.first_name,
            last_name: input.last_name,
            email: input.email,
            phone: input.phone_number ?? undefined,
          })
        ).message,
    }),
  }),

  /** The button on `/anmeldung/absagen`: the signed token from the mail frees the seat once. */
  cancelByLink: defineAction({
    accept: 'form',
    input: z.object({ token: z.string().nullish() }),
    handler: async ({ token }, context) => {
      rateLimited('cancel', 10, context)

      const result = await cancelByToken(token ?? '')

      if (result === 'cancelled') await purgePublicCache(context)

      return result
    },
  }),

  /* ── The host ────────────────────────────────────────────────────────────── */

  /** Seats someone by hand, also on a full evening; `notify` sends the confirmation. */
  add: defineAction({
    accept: 'form',
    input: personFields.extend({ event: id, notify: z.boolean().default(false) }),
    handler: host(async ({ event: eventId, notify, ...fields }) => {
      const result = await seatByHand(eventOf(eventId).id, toPerson(fields), notify)

      if (result === 'duplicate') throw new ActionError({ code: 'CONFLICT', message: 'Diese Adresse ist für den Abend schon angemeldet.' })

      return toEvening(eventId, 'seated')
    }),
  }),

  /** Frees the seat; the row stays (cancelled). */
  cancel: defineAction({
    accept: 'form',
    input: ref,
    handler: host(({ id: registrationId }) => {
      const { event_id } = registrationOf(registrationId)

      registrationStore.setStatus(registrationId, 'cancelled')

      return toEvening(event_id, 'cancelled')
    }),
  }),

  restore: defineAction({
    accept: 'form',
    input: ref,
    handler: host(({ id: registrationId }) => {
      const { event_id } = registrationOf(registrationId)

      registrationStore.setStatus(registrationId, 'registered')

      return toEvening(event_id, 'restored')
    }),
  }),

  /** The host's private note on a registration. */
  note: defineAction({
    accept: 'form',
    input: ref.extend({ note: z.string().trim().max(1000).nullish() }),
    handler: host(({ id: registrationId, note }) => {
      const { event_id } = registrationOf(registrationId)

      registrationStore.setNote(registrationId, note ?? '')

      return toEvening(event_id, 'saved')
    }),
  }),

  /** Sends the confirmation again (and stamps it). */
  resend: defineAction({
    accept: 'form',
    input: ref,
    handler: host(async ({ id: registrationId }) => {
      const found = registrationOf(registrationId)

      if (!(await sendConfirmation(eventOf(found.event_id), found))) {
        throw new ActionError({ code: 'BAD_GATEWAY', message: 'Die E-Mail konnte nicht gesendet werden. Sieh im Protokoll des Servers nach.' })
      }

      return toEvening(found.event_id, 'resent')
    }),
  }),

  /** Gone for good, without a word to him; cancelling is enough to free the seat. */
  remove: defineAction({
    accept: 'form',
    input: ref,
    handler: host(({ id: registrationId }) => {
      const { event_id } = registrationOf(registrationId)

      registrationStore.remove(registrationId)

      return toEvening(event_id, 'deleted')
    }),
  }),
}

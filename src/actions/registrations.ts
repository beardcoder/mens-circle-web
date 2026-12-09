/**
 * Registrations (`actions.registration.*`): the visitor's sign-up and cancel link,
 * and the host's work on an evening's list. The rules live in `features/registrations`.
 */
import { ActionError, defineAction } from 'astro:actions'
import { z } from 'astro/zod'

import { personFields, toPerson } from '@features/participants/validation'
import type { RegistrationRecord } from '@features/registrations/registration'
import { cancelByLink, cancelRegistration, restoreRegistration } from '@features/registrations/server/cancel-registration'
import { deleteRegistration, noteRegistration } from '@features/registrations/server/edit-registration'
import { findRegistration } from '@features/registrations/server/queries'
import { confirmationMessage, registerForEvent, seatByHand, sendConfirmation } from '@features/registrations/server/sign-up'
import { signUpFields } from '@features/registrations/validation'
import { id } from '@lib/fields'
import { purgePublicCache } from '@server/public-cache'

import { eventOf, toEvening } from './events'
import { gone, host, rateLimited, visitor } from './guards'

/** The registration a form names, or a refusal when it is gone. */
const registrationOf = (registrationId: string): RegistrationRecord => {
  const found = findRegistration(registrationId)

  if (!found) throw gone('Diese Anmeldung')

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
      run: (input) =>
        registerForEvent(input.event_id, { firstName: input.first_name, lastName: input.last_name, email: input.email, phone: input.phone_number ?? '' }),
    }),
  }),

  /** The button on `/anmeldung/absagen`: the signed token from the mail frees the seat once. */
  cancelByLink: defineAction({
    accept: 'form',
    input: z.object({ token: z.string().nullish() }),
    handler: async ({ token }, context) => {
      rateLimited('cancel', 10, context)

      const result = await cancelByLink(token ?? '')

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
      if ((await seatByHand(eventOf(eventId), toPerson(fields), notify)) === 'duplicate') {
        throw new ActionError({ code: 'CONFLICT', message: 'Diese Adresse ist für den Abend schon angemeldet.' })
      }

      return toEvening(eventId, 'seated')
    }),
  }),

  /** Frees the seat; the row stays (cancelled). */
  cancel: defineAction({
    accept: 'form',
    input: ref,
    handler: host(({ id: registrationId }) => {
      const { event_id } = registrationOf(registrationId)

      cancelRegistration(registrationId)

      return toEvening(event_id, 'cancelled')
    }),
  }),

  restore: defineAction({
    accept: 'form',
    input: ref,
    handler: host(({ id: registrationId }) => {
      const { event_id } = registrationOf(registrationId)

      restoreRegistration(registrationId)

      return toEvening(event_id, 'restored')
    }),
  }),

  /** The host's private note on a registration. */
  note: defineAction({
    accept: 'form',
    input: ref.extend({ note: z.string().trim().max(1000).nullish() }),
    handler: host(({ id: registrationId, note }) => {
      const { event_id } = registrationOf(registrationId)

      noteRegistration(registrationId, note ?? '')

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

  /** Gone for good, without a word to them; cancelling is enough to free the seat. */
  remove: defineAction({
    accept: 'form',
    input: ref,
    handler: host(({ id: registrationId }) => {
      const { event_id } = registrationOf(registrationId)

      deleteRegistration(registrationId)

      return toEvening(event_id, 'deleted')
    }),
  }),
}

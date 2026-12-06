/**
 * What happens to a registration: the public sign-up and the cancel link, and what
 * the host does in the back office (seat someone by hand, cancel, send the
 * confirmation again, write to everyone on the list). The database work is in
 * store.ts; here it meets the mails. A mail that fails is logged and never undoes
 * what caused it.
 */
import type { EventRecord } from '../shared/event-row'
import { holdsASeat } from '../shared/event-row'
import { cancelUrlFor, readCancelToken } from './cancel-token'
import { adminNotification, eventMessage, registrationConfirmation } from './mail'
import { deliver } from './mailer'
import {
  eventById,
  logEventMessage,
  type Person,
  registrationById,
  type RegistrationRecord,
  registrationsOf,
  setRegistrationStatus,
  stampRegistration,
  takeSeat,
} from './store'

/** A refusal worded for whoever asked, with its HTTP status. */
export class Refusal extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message)
  }
}

export interface RegistrationInput {
  event_id: string
  first_name: string
  last_name: string
  email: string
  phone?: string
}

export const confirmationMessage = (firstName: string): string => `Dein Platz ist reserviert, ${firstName}. Die Bestätigung kommt per E-Mail.`

const personOf = (registration: RegistrationRecord): Person => ({
  firstName: registration.first_name,
  lastName: registration.last_name,
  email: registration.email,
  phone: registration.phone,
})

/** Sends the confirmation with the calendar and cancel links; stamps the registration when it left. */
export const sendConfirmation = async (event: EventRecord, registration: RegistrationRecord): Promise<boolean> => {
  const cancelUrl = await cancelUrlFor(registration.id, event.event_date)
  const sent = await deliver(registrationConfirmation(event, personOf(registration), cancelUrl))

  if (sent) stampRegistration(registration.id, 'confirmation_sent_at')

  return sent
}

/** A public sign-up: a published, upcoming event with a free seat, one seat per address. */
export async function register(input: RegistrationInput): Promise<{ message: string }> {
  const event = eventById(input.event_id)

  if (!event?.is_published) throw new Refusal('Diesen Termin konnte ich nicht finden.', 404)

  if (event.is_past) throw new Refusal('Dieser Termin ist vorbei. Schau bei den kommenden Treffen nach einem freien Platz.', 410)

  const person: Person = {
    firstName: input.first_name.trim(),
    lastName: input.last_name.trim(),
    email: input.email.trim().toLowerCase(),
    phone: input.phone?.trim() ?? '',
  }

  const seat = takeSeat(event.id, person)

  if (!seat.ok) {
    throw new Refusal(seat.reason === 'duplicate' ? 'Du bist für diesen Termin bereits angemeldet.' : 'Für diesen Termin sind alle Plätze vergeben.', 409)
  }

  await sendConfirmation(event, seat.registration)
  await deliver(adminNotification(event, person, seat.seatsTaken))

  return { message: confirmationMessage(person.firstName) }
}

/** The signed link from a participant mail: frees the seat once. */
export async function cancelByToken(token: string): Promise<'cancelled' | 'already' | 'invalid'> {
  const id = await readCancelToken(token)
  const registration = id ? registrationById(id) : null

  if (!registration) return 'invalid'

  if (!holdsASeat(registration.status)) return 'already'

  setRegistrationStatus(registration.id, 'cancelled')

  return 'cancelled'
}

/**
 * The host seats someone by hand, also on a full evening. `notify` sends the
 * confirmation as for a public sign-up.
 */
export async function seatByHand(eventId: string, person: Person, notify: boolean): Promise<'seated' | 'duplicate' | 'missing'> {
  const event = eventById(eventId)

  if (!event) return 'missing'

  const seat = takeSeat(eventId, { ...person, email: person.email.trim().toLowerCase() }, { overbook: true })

  if (!seat.ok) return 'duplicate'

  if (notify) await sendConfirmation(event, seat.registration)

  return 'seated'
}

/** The host's message to everyone who holds a seat; each mail carries the recipient's own cancel link. */
export async function sendEventMessage(eventId: string, subject: string, body: string): Promise<{ sent: number; failed: number }> {
  const event = eventById(eventId)

  if (!event) return { sent: 0, failed: 0 }

  let sent = 0
  let failed = 0

  for (const registration of registrationsOf(eventId).filter((r) => holdsASeat(r.status))) {
    const cancelUrl = event.is_past ? '' : await cancelUrlFor(registration.id, event.event_date)

    if (await deliver(eventMessage(event, personOf(registration), subject, body, cancelUrl))) sent++
    else failed++
  }

  logEventMessage(eventId, { subject, body, recipients: sent, failed })

  return { sent, failed }
}

/**
 * What the host can do on an evening's page in the back office, by the `intent` its
 * forms post. Each answers with the code of the note the page shows next (admin.ts).
 */
import type { EventRecord } from '../shared/event-row'
import { field, readPersonForm } from './admin'
import { seatByHand, sendConfirmation, sendEventMessage } from './registration'
import { deleteRegistration, registrationById, type RegistrationRecord, setEventPublished, setRegistrationNote, setRegistrationStatus } from './store'

type Handler = (event: EventRecord, form: FormData) => Promise<string> | string

/** The registration a form names, only if it belongs to this evening. */
const own = (event: EventRecord, form: FormData): RegistrationRecord | null => {
  const registration = registrationById(field(form, 'registration'))

  return registration?.event_id === event.id ? registration : null
}

const onRegistration =
  (act: (registration: RegistrationRecord, event: EventRecord, form: FormData) => Promise<string> | string): Handler =>
  (event, form) => {
    const registration = own(event, form)

    return registration ? act(registration, event, form) : 'invalid'
  }

const HANDLERS: Record<string, Handler> = {
  publish: (event) => {
    setEventPublished(event.id, true)

    return 'published'
  },
  unpublish: (event) => {
    setEventPublished(event.id, false)

    return 'unpublished'
  },
  add: async (event, form) => {
    const { person } = readPersonForm(form)

    if (!person) return 'invalid'

    const result = await seatByHand(event.id, person, !!form.get('notify'))

    return result === 'seated' ? 'seated' : result === 'duplicate' ? 'duplicate' : 'invalid'
  },
  cancel: onRegistration((registration) => {
    setRegistrationStatus(registration.id, 'cancelled')

    return 'cancelled'
  }),
  restore: onRegistration((registration) => {
    setRegistrationStatus(registration.id, 'registered')

    return 'restored'
  }),
  remove: onRegistration((registration) => {
    deleteRegistration(registration.id)

    return 'deleted'
  }),
  note: onRegistration((registration, _event, form) => {
    setRegistrationNote(registration.id, field(form, 'note', 1000))

    return 'saved'
  }),
  resend: onRegistration(async (registration, event) => ((await sendConfirmation(event, registration)) ? 'resent' : 'mail-failed')),
  message: async (event, form) => {
    const subject = field(form, 'subject', 150)
    const body = field(form, 'body', 5000)

    if (!subject || !body) return 'invalid'

    const { sent, failed } = await sendEventMessage(event.id, subject, body)

    if (sent + failed === 0) return 'no-recipients'

    return failed > 0 ? 'mail-failed' : `sent-${sent}`
  },
}

export const handleEventPost = async (event: EventRecord, form: FormData): Promise<string> =>
  (await HANDLERS[field(form, 'intent')]?.(event, form)) ?? 'invalid'

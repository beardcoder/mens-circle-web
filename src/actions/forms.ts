import { type ActionAPIContext, ActionError, defineAction } from 'astro:actions'
import { z } from 'astro/zod'

import { config } from '@lib/server/config'
import { subscribeToNewsletter } from '@lib/server/listmonk'
import { purgePublicCache } from '@lib/server/public-data'
import { clientIp, peerAddress, rateLimit } from '@lib/server/ratelimit'
import { cancelByToken, confirmationMessage, Refusal, register } from '@lib/server/registration'
import { testimonialStore } from '@lib/server/stores'

const limited = (key: string, maxPerHour: number, context: ActionAPIContext): boolean =>
  !rateLimit(key, clientIp(context.request, peerAddress(context), config.TRUSTED_PROXY), maxPerHour, 3600)

const TOO_MANY = 'Zu viele Anfragen. Versuch es in einer Stunde noch einmal.'

/**
 * The public forms: rate-limited per IP, answered in the visitor's language, and never
 * leaking an internal error. The handler returns the message for the visitor or throws
 * a `Refusal` worded for him. A filled honeypot (`website`) gets `fakeSuccess` unhandled;
 * `onSuccess` runs after an accepted submission (a registration changes the seat counts).
 */
const publicForm =
  <T>(
    key: string,
    maxPerHour: number,
    handler: (input: T) => Promise<string>,
    fakeSuccess: (input: T) => string,
    onSuccess?: (context: ActionAPIContext) => Promise<void>,
  ) =>
  async (input: T & { website?: string | null }, context: ActionAPIContext): Promise<{ message: string }> => {
    if (input.website?.trim()) return { message: fakeSuccess(input) }

    if (limited(key, maxPerHour, context)) throw new ActionError({ code: 'TOO_MANY_REQUESTS', message: TOO_MANY })

    let message: string

    try {
      message = await handler(input)
    } catch (err) {
      if (err instanceof Refusal) throw new ActionError({ code: ActionError.statusToCode(err.status), message: err.message })

      // eslint-disable-next-line no-console
      console.error(`[actions] ${key} failed`, String(err))
      throw new ActionError({ code: 'INTERNAL_SERVER_ERROR', message: 'Das Formular konnte nicht verarbeitet werden. Versuch es später noch einmal.' })
    }

    await onSuccess?.(context)

    return { message }
  }

/* Field rules for the public forms, worded for the visitor. */
const required = (message: string) => z.string({ error: message }).trim().min(1, { error: message })

const email = z
  .string({ error: 'Bitte gib deine E-Mail-Adresse an.' })
  .trim()
  .toLowerCase()
  .pipe(z.email({ error: 'Bitte prüfe, ob deine E-Mail-Adresse richtig geschrieben ist.' }))

const optional = z.string().trim().nullish()
const privacy = z.boolean().refine(Boolean, { error: 'Bitte setze das Häkchen bei der Datenschutzerklärung.' })
/** Honeypot — real users never see it, so they leave it empty. */
const website = z.string().nullish()

const registration = z.object({
  event_id: required('Bitte wähle einen Termin aus.'),
  first_name: required('Bitte gib deinen Vornamen an.'),
  last_name: required('Bitte gib deinen Nachnamen an.'),
  email,
  phone_number: optional,
  privacy,
  website,
})

const testimonial = z.object({
  quote: required('Bitte schreib ein paar Sätze über deinen Abend.')
    .min(10, { error: 'Dein Text braucht mindestens 10 Zeichen.' })
    .max(1000, { error: 'Bitte kürze deinen Text auf maximal 1000 Zeichen.' }),
  author_name: optional,
  role: optional,
  privacy,
  website,
})

const NEWSLETTER_SUCCESS = 'Schau in dein Postfach und klicke auf den Bestätigungslink. Dann bekommst du die neuen Termine per E-Mail.'
const TESTIMONIAL_SUCCESS = 'Danke, dein Text ist angekommen. Ich lese ihn, bevor er auf der Website erscheint.'

/** Takes the seat and sends the mails; a refusal (full, twice, past) reaches the visitor in its own words. */
const signUp = async (input: z.output<typeof registration>): Promise<string> =>
  (
    await register({
      event_id: input.event_id,
      first_name: input.first_name,
      last_name: input.last_name,
      email: input.email,
      phone: input.phone_number ?? undefined,
    })
  ).message

const subscribe = async (input: { email: string }): Promise<string> => {
  const result = await subscribeToNewsletter(input.email, '')

  if (result.status === 'exists') throw new Refusal('Diese Adresse steht schon im Verteiler.', 409)

  if (!result.ok) throw new Refusal('Ich konnte deine Adresse gerade nicht in den Verteiler aufnehmen. Versuch es später noch einmal.', 502)

  return NEWSLETTER_SUCCESS
}

/** Stored unpublished: the voice appears once the host publishes it in the back office. */
const submitVoice = async (input: z.output<typeof testimonial>): Promise<string> => {
  testimonialStore.create({ quote: input.quote, name: input.author_name ?? '', role: input.role ?? '' })

  return TESTIMONIAL_SUCCESS
}

export const forms = {
  register: defineAction({
    accept: 'form',
    input: registration,
    handler: publicForm('event-register', 5, signUp, (input) => confirmationMessage(input.first_name), purgePublicCache),
  }),

  subscribeNewsletter: defineAction({
    accept: 'form',
    input: z.object({ email, website }),
    handler: publicForm('newsletter', 5, subscribe, () => NEWSLETTER_SUCCESS),
  }),

  submitTestimonial: defineAction({
    accept: 'form',
    input: testimonial,
    handler: publicForm('testimonial', 3, submitVoice, () => TESTIMONIAL_SUCCESS),
  }),

  /** The button on `/anmeldung/absagen`: the signed token from the mail frees the seat once. */
  cancelRegistration: defineAction({
    accept: 'form',
    input: z.object({ token: z.string().nullish() }),
    handler: async ({ token }, context) => {
      if (limited('cancel', 10, context)) throw new ActionError({ code: 'TOO_MANY_REQUESTS', message: TOO_MANY })

      const result = await cancelByToken(token ?? '')

      if (result === 'cancelled') await purgePublicCache(context)

      return result
    },
  }),
}

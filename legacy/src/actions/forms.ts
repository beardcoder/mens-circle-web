import { type ActionAPIContext, ActionError, defineAction } from 'astro:actions'
import { z } from 'astro/zod'

import { config } from '@lib/server/config'
import { accepted, type FormResult, rejected } from '@lib/server/form-submission'
import { subscribeToNewsletter } from '@lib/server/listmonk'
import { purgePublicCache } from '@lib/server/public-data'
import { clientIp, peerAddress, rateLimit } from '@lib/server/ratelimit'
import { confirmationMessage, Refusal, register } from '@lib/server/registration'
import { createTestimonial } from '@lib/server/store'

/**
 * The public forms: rate-limited per IP, answered in the visitor's language, and never
 * leaking an internal error. A filled honeypot (`website`) gets `fakeSuccess` unhandled;
 * `onSuccess` runs after an accepted submission (a registration changes the seat counts).
 */
const publicForm =
  <T>(
    key: string,
    maxPerHour: number,
    handler: (input: T, context: ActionAPIContext) => Promise<FormResult>,
    fakeSuccess: (input: T) => string,
    onSuccess?: (context: ActionAPIContext) => Promise<void>,
  ) =>
  async (input: T & { website?: string | null }, context: ActionAPIContext): Promise<{ message: string }> => {
    if (input.website?.trim()) return { message: fakeSuccess(input) }

    if (!rateLimit(key, clientIp(context.request, peerAddress(context), config.TRUSTED_PROXY), maxPerHour, 3600)) {
      throw new ActionError({
        code: 'TOO_MANY_REQUESTS',
        message: 'Zu viele Anfragen. Versuch es in einer Stunde noch einmal.',
      })
    }

    let result: FormResult

    try {
      result = await handler(input, context)
    } catch (err) {
      if (err instanceof Refusal) throw new ActionError({ code: ActionError.statusToCode(err.status), message: err.message })

      // eslint-disable-next-line no-console
      console.error(`[actions] ${key} failed`, String(err))
      throw new ActionError({
        code: 'INTERNAL_SERVER_ERROR',
        message: 'Das Formular konnte nicht verarbeitet werden. Versuch es später noch einmal.',
      })
    }

    if (!result.body.success) {
      throw new ActionError({ code: ActionError.statusToCode(result.status), message: result.body.message })
    }

    await onSuccess?.(context)

    return { message: result.body.message }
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

const NEWSLETTER_SUCCESS = 'Schau in dein Postfach und klicke auf den Bestätigungslink. Dann bekommst du die neuen Termine per E-Mail.'

const subscribe = async (input: { email: string }): Promise<FormResult> => {
  const result = await subscribeToNewsletter(input.email, '')

  if (result.status === 'exists') return rejected(409, 'Diese Adresse steht schon im Verteiler.')

  if (!result.ok) return rejected(502, 'Ich konnte deine Adresse gerade nicht in den Verteiler aufnehmen. Versuch es später noch einmal.')

  return accepted(NEWSLETTER_SUCCESS)
}

const TESTIMONIAL_SUCCESS = 'Danke, dein Text ist angekommen. Ich lese ihn, bevor er auf der Website erscheint.'

/** Takes the seat and sends the mails; a refusal (full, twice, past) reaches the visitor in its own words. */
const signUp = async (input: Registration): Promise<FormResult> => {
  const { message } = await register({
    event_id: input.event_id,
    first_name: input.first_name,
    last_name: input.last_name,
    email: input.email,
    phone: input.phone_number ?? undefined,
  })

  return accepted(message)
}

/** Stored unpublished: the voice appears once the host publishes it in the back office. */
const submitVoice = async (input: Testimonial): Promise<FormResult> => {
  createTestimonial({ quote: input.quote, name: input.author_name ?? '', role: input.role ?? '' })

  return accepted(TESTIMONIAL_SUCCESS)
}

type Registration = {
  event_id: string
  first_name: string
  last_name: string
  email: string
  phone_number?: string | null
}
type Testimonial = { quote: string; author_name?: string | null; role?: string | null }

export const forms = {
  register: defineAction({
    accept: 'form',
    input: z.object({
      event_id: required('Bitte wähle einen Termin aus.'),
      first_name: required('Bitte gib deinen Vornamen an.'),
      last_name: required('Bitte gib deinen Nachnamen an.'),
      email,
      phone_number: optional,
      privacy,
      website,
    }),
    handler: publicForm('event-register', 5, signUp, (input) => confirmationMessage(input.first_name), purgePublicCache),
  }),

  subscribeNewsletter: defineAction({
    accept: 'form',
    input: z.object({ email, website }),
    handler: publicForm('newsletter', 5, subscribe, () => NEWSLETTER_SUCCESS),
  }),

  submitTestimonial: defineAction({
    accept: 'form',
    input: z.object({
      quote: required('Bitte schreib ein paar Sätze über deinen Abend.')
        .min(10, { error: 'Dein Text braucht mindestens 10 Zeichen.' })
        .max(1000, { error: 'Bitte kürze deinen Text auf maximal 1000 Zeichen.' }),
      author_name: optional,
      role: optional,
      privacy,
      website,
    }),
    handler: publicForm('testimonial', 3, submitVoice, () => TESTIMONIAL_SUCCESS),
  }),
}

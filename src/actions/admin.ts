import { type ActionAPIContext, ActionError, defineAction } from 'astro:actions'
import { z } from 'astro/zod'

import { eventFields, id, messageFields, personFields, toEventInput, toPerson, voiceFields } from '@lib/server/admin'
import { config } from '@lib/server/config'
import { purgePublicCache } from '@lib/server/public-data'
import { clientIp, peerAddress, rateLimit } from '@lib/server/ratelimit'
import { seatByHand, sendConfirmation, sendEventMessage } from '@lib/server/registration'
import { passwordMatches, safeTarget, signedIn, signIn, signOut } from '@lib/server/session'
import { eventStore, participantStore, type RegistrationRecord, registrationStore, testimonialStore } from '@lib/server/stores'
import type { EventRecord } from '@lib/shared/event-row'

/**
 * The back office's writes. Each is a plain form on a page under `/admin`
 * (`<form method="post" action={actions.admin.…}>`, no script) and answers where to
 * go next with the code of the note shown there. The middleware runs them and
 * redirects (POST, redirect, GET); a refusal renders the page again with its message.
 */
export interface Done {
  to: string
  /** A key of NOTES in `lib/server/admin.ts` (or `sent-<n>`); empty for no note. */
  ok: string
}

/** Only for the signed-in host; every write empties the public route cache. */
const host =
  <I>(run: (input: I, context: ActionAPIContext) => Done | Promise<Done>) =>
  async (input: I, context: ActionAPIContext): Promise<Done> => {
    if (!signedIn(context.cookies)) throw new ActionError({ code: 'UNAUTHORIZED', message: 'Bitte melde dich an.' })

    const done = await run(input, context)

    await purgePublicCache(context)

    return done
  }

const gone = (what: string) => new ActionError({ code: 'NOT_FOUND', message: `${what} gibt es nicht mehr.` })

const eventOf = (eventId: string): EventRecord => {
  const found = eventStore.byId(eventId)

  if (!found) throw gone('Diesen Termin')

  return found
}

const registrationOf = (registrationId: string): RegistrationRecord => {
  const found = registrationStore.byId(registrationId)

  if (!found) throw gone('Diese Anmeldung')

  return found
}

const eventPage = (eventId: string, ok: string): Done => ({ to: `/admin/termine/${eventId}`, ok })

const ref = z.object({ id })

/* ── Evenings ─────────────────────────────────────────────────────────────── */

const event = {
  create: defineAction({
    accept: 'form',
    input: eventFields,
    handler: host((fields) => eventPage(eventStore.create(toEventInput(fields)).id, 'created')),
  }),

  update: defineAction({
    accept: 'form',
    input: eventFields.extend({ id }),
    handler: host(({ id: eventId, ...fields }) => {
      eventStore.update(eventOf(eventId).id, toEventInput(fields))

      return eventPage(eventId, 'saved')
    }),
  }),

  publish: defineAction({
    accept: 'form',
    input: ref,
    handler: host(({ id: eventId }) => {
      eventStore.setPublished(eventOf(eventId).id, true)

      return eventPage(eventId, 'published')
    }),
  }),

  unpublish: defineAction({
    accept: 'form',
    input: ref,
    handler: host(({ id: eventId }) => {
      eventStore.setPublished(eventOf(eventId).id, false)

      return eventPage(eventId, 'unpublished')
    }),
  }),

  remove: defineAction({
    accept: 'form',
    input: ref,
    handler: host(({ id: eventId }) => {
      eventStore.remove(eventId)

      return { to: '/admin/termine', ok: 'deleted' }
    }),
  }),

  /** To everyone who holds a seat, each with his own cancel link; logged on the evening. */
  message: defineAction({
    accept: 'form',
    input: messageFields,
    handler: host(async ({ id: eventId, subject, body }) => {
      const { sent, failed } = await sendEventMessage(eventOf(eventId).id, subject, body)

      if (sent + failed === 0) throw new ActionError({ code: 'CONFLICT', message: 'Für diesen Abend ist niemand angemeldet.' })

      if (failed > 0) throw new ActionError({ code: 'BAD_GATEWAY', message: `${failed} von ${sent + failed} E-Mails konnten nicht gesendet werden.` })

      return eventPage(eventId, `sent-${sent}`)
    }),
  }),
}

/* ── Registrations ────────────────────────────────────────────────────────── */

const MAIL_FAILED = 'Die E-Mail konnte nicht gesendet werden. Sieh im Protokoll des Servers nach.'

const registration = {
  /** The host seats someone, also on a full evening. */
  add: defineAction({
    accept: 'form',
    input: personFields.extend({ event: id, notify: z.boolean().default(false) }),
    handler: host(async ({ event: eventId, notify, ...fields }) => {
      const result = await seatByHand(eventOf(eventId).id, toPerson(fields), notify)

      if (result === 'duplicate') throw new ActionError({ code: 'CONFLICT', message: 'Diese Adresse ist für den Abend schon angemeldet.' })

      return eventPage(eventId, 'seated')
    }),
  }),

  cancel: defineAction({
    accept: 'form',
    input: ref,
    handler: host(({ id: registrationId }) => {
      const { event_id } = registrationOf(registrationId)

      registrationStore.setStatus(registrationId, 'cancelled')

      return eventPage(event_id, 'cancelled')
    }),
  }),

  restore: defineAction({
    accept: 'form',
    input: ref,
    handler: host(({ id: registrationId }) => {
      const { event_id } = registrationOf(registrationId)

      registrationStore.setStatus(registrationId, 'registered')

      return eventPage(event_id, 'restored')
    }),
  }),

  note: defineAction({
    accept: 'form',
    input: ref.extend({ note: z.string().trim().max(1000).nullish() }),
    handler: host(({ id: registrationId, note }) => {
      const { event_id } = registrationOf(registrationId)

      registrationStore.setNote(registrationId, note ?? '')

      return eventPage(event_id, 'saved')
    }),
  }),

  resend: defineAction({
    accept: 'form',
    input: ref,
    handler: host(async ({ id: registrationId }) => {
      const found = registrationOf(registrationId)

      if (!(await sendConfirmation(eventOf(found.event_id), found))) throw new ActionError({ code: 'BAD_GATEWAY', message: MAIL_FAILED })

      return eventPage(found.event_id, 'resent')
    }),
  }),

  /** Gone for good, without a word to him; cancelling is enough to free the seat. */
  remove: defineAction({
    accept: 'form',
    input: ref,
    handler: host(({ id: registrationId }) => {
      const { event_id } = registrationOf(registrationId)

      registrationStore.remove(registrationId)

      return eventPage(event_id, 'deleted')
    }),
  }),
}

/* ── People ───────────────────────────────────────────────────────────────── */

const person = {
  update: defineAction({
    accept: 'form',
    input: personFields.extend({ id }),
    handler: host(({ id: personId, ...fields }) => {
      if (!participantStore.byId(personId)) throw gone('Diese Person')

      if (!participantStore.update(personId, toPerson(fields))) {
        throw new ActionError({ code: 'CONFLICT', message: 'Diese E-Mail-Adresse gehört schon zu einer anderen Person.' })
      }

      return { to: `/admin/teilnehmer/${personId}`, ok: 'saved' }
    }),
  }),

  remove: defineAction({
    accept: 'form',
    input: ref,
    handler: host(({ id: personId }) => {
      participantStore.remove(personId)

      return { to: '/admin/teilnehmer', ok: 'deleted' }
    }),
  }),
}

/* ── Voices ───────────────────────────────────────────────────────────────── */

const VOICES = '/admin/stimmen'

const voice = {
  /** Typed in by the host: public at once. */
  create: defineAction({
    accept: 'form',
    input: voiceFields,
    handler: host((fields) => {
      testimonialStore.create(fields, true)

      return { to: VOICES, ok: 'saved' }
    }),
  }),

  update: defineAction({
    accept: 'form',
    input: voiceFields.extend({ id }),
    handler: host(({ id: voiceId, ...fields }) => {
      testimonialStore.update(voiceId, fields)

      return { to: VOICES, ok: 'saved' }
    }),
  }),

  publish: defineAction({
    accept: 'form',
    input: ref,
    handler: host(({ id: voiceId }) => {
      testimonialStore.setPublished(voiceId, true)

      return { to: VOICES, ok: 'published-voice' }
    }),
  }),

  unpublish: defineAction({
    accept: 'form',
    input: ref,
    handler: host(({ id: voiceId }) => {
      testimonialStore.setPublished(voiceId, false)

      return { to: VOICES, ok: 'saved' }
    }),
  }),

  remove: defineAction({
    accept: 'form',
    input: ref,
    handler: host(({ id: voiceId }) => {
      testimonialStore.remove(voiceId)

      return { to: VOICES, ok: 'deleted' }
    }),
  }),
}

/* ── Session ──────────────────────────────────────────────────────────────── */

const session = {
  /** Rate-limited per IP; `?weiter=` is where the sign-in was asked for. */
  signIn: defineAction({
    accept: 'form',
    input: z.object({ password: z.string().nullish() }),
    handler: async ({ password }, context): Promise<Done> => {
      if (!rateLimit('admin-login', clientIp(context.request, peerAddress(context), config.TRUSTED_PROXY), 10, 900)) {
        throw new ActionError({ code: 'TOO_MANY_REQUESTS', message: 'Zu viele Versuche. Warte eine Viertelstunde.' })
      }

      if (!(await passwordMatches(password ?? ''))) throw new ActionError({ code: 'UNAUTHORIZED', message: 'Das Passwort stimmt nicht.' })

      signIn(context.cookies, context.url.protocol === 'https:')

      return { to: safeTarget(context.url.searchParams.get('weiter')), ok: '' }
    },
  }),

  signOut: defineAction({
    accept: 'form',
    handler: (_input, context): Done => {
      signOut(context.cookies)

      return { to: '/admin/login', ok: '' }
    },
  }),
}

export const admin = { event, registration, person, voice, session }

/**
 * Who may call an action, and how it answers. Two kinds:
 *
 * - `host()`: the back office. Only as a plain form on a page under `/admin` (never
 *   over `/_actions`), only with a session; answers `Done` (where to go next, the
 *   note there), and every write empties the public route cache. The middleware
 *   runs these and redirects (POST, redirect, GET).
 * - `visitor()`: the public forms. Rate-limited per IP, a filled honeypot gets a
 *   fake success, a `Refusal` reaches the visitor in its own words, and no internal
 *   error is ever shown.
 */
import { type ActionAPIContext, ActionError } from 'astro:actions'

import { config } from '@lib/server/config'
import { purgePublicCache } from '@lib/server/public-data'
import { clientIp, peerAddress, rateLimit } from '@lib/server/ratelimit'
import { Refusal } from '@lib/server/refusal'
import { signedIn } from '@lib/server/session'

/** What a back-office action answers. */
export interface Done {
  to: string
  /** A key of NOTES in `lib/server/admin.ts` (or `sent-<n>`); empty for no note. */
  ok: string
}

/* ── The back office ──────────────────────────────────────────────────────── */

const BACK_OFFICE = /^\/admin(?:\/|$)/

/** A back-office action runs only as a form posted from a page under `/admin`. */
export const fromBackOffice = (context: ActionAPIContext): void => {
  if (!BACK_OFFICE.test(context.url.pathname)) throw new ActionError({ code: 'NOT_FOUND' })
}

/** Only for the signed-in host, from the back office; every write empties the public route cache. */
export const host =
  <I>(run: (input: I, context: ActionAPIContext) => Done | Promise<Done>) =>
  async (input: I, context: ActionAPIContext): Promise<Done> => {
    fromBackOffice(context)

    if (!signedIn(context.cookies)) throw new ActionError({ code: 'UNAUTHORIZED', message: 'Bitte melde dich an.' })

    const done = await run(input, context)

    await purgePublicCache(context)

    return done
  }

/** A row that is gone by the time the form arrives. */
export const gone = (what: string): ActionError => new ActionError({ code: 'NOT_FOUND', message: `${what} gibt es nicht mehr.` })

/* ── The public forms ─────────────────────────────────────────────────────── */

const TOO_MANY = 'Zu viele Anfragen. Versuch es in einer Stunde noch einmal.'

/** Throws once this address has sent `maxPerHour` requests of this kind. */
export const rateLimited = (key: string, maxPerHour: number, context: ActionAPIContext): void => {
  if (!rateLimit(key, clientIp(context.request, peerAddress(context), config.TRUSTED_PROXY), maxPerHour, 3600)) {
    throw new ActionError({ code: 'TOO_MANY_REQUESTS', message: TOO_MANY })
  }
}

interface VisitorForm<T> {
  /** The rate limit's bucket. */
  key: string
  maxPerHour: number
  /** Returns the message for the visitor, or throws a `Refusal` worded for him. */
  run: (input: T) => Promise<string>
  /** What a filled honeypot reads. */
  fakeSuccess: (input: T) => string
  /** After an accepted submission that changes what the public pages show. */
  changesPublicPages?: boolean
}

/** A public form. */
export const visitor =
  <T>(form: VisitorForm<T>) =>
  async (input: T & { website?: string | null }, context: ActionAPIContext): Promise<{ message: string }> => {
    if (input.website?.trim()) return { message: form.fakeSuccess(input) }

    rateLimited(form.key, form.maxPerHour, context)

    let message: string

    try {
      message = await form.run(input)
    } catch (err) {
      if (err instanceof Refusal) throw new ActionError({ code: ActionError.statusToCode(err.status), message: err.message })

      // eslint-disable-next-line no-console
      console.error(`[actions] ${form.key} failed`, String(err))
      throw new ActionError({ code: 'INTERNAL_SERVER_ERROR', message: 'Das Formular konnte nicht verarbeitet werden. Versuch es später noch einmal.' })
    }

    if (form.changesPublicPages) await purgePublicCache(context)

    return { message }
  }

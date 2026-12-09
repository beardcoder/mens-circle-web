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
import { type ActionAPIContext, ActionError, defineAction } from 'astro:actions'
import { z } from 'astro/zod'

import { id } from '@lib/fields'
import { signedIn } from '@server/auth'
import { inBackOffice } from '@server/back-office'
import { config } from '@server/config'
import { purgePublicCache } from '@server/public-cache'
import { clientIp, peerAddress, rateLimit } from '@server/ratelimit'
import { Refusal } from '@server/refusal'

/** What a back-office action answers. */
export interface Done {
  to: string
  /** A key of NOTES in `server/back-office.ts` (or `sent-<n>`); empty for no note. */
  ok: string
}

/* ── The back office ──────────────────────────────────────────────────────── */

/** A back-office action runs only as a form posted from a page under `/admin` (never over `/_actions`): elsewhere it does not exist. */
export const requireBackOfficeForm = (context: ActionAPIContext): void => {
  if (!inBackOffice(context.url.pathname)) throw new ActionError({ code: 'NOT_FOUND' })
}

/** The host's actions: from the back office, and only with a session. Hiding a button is never the check. */
const requireHost = (context: ActionAPIContext): void => {
  requireBackOfficeForm(context)

  if (!signedIn(context.cookies)) throw new ActionError({ code: 'UNAUTHORIZED', message: 'Bitte melde dich an.' })
}

/** Only for the signed-in host, from the back office; every write empties the public route cache. */
export const host =
  <I>(run: (input: I, context: ActionAPIContext) => Done | Promise<Done>) =>
  async (input: I, context: ActionAPIContext): Promise<Done> => {
    requireHost(context)

    const done = await run(input, context)

    await purgePublicCache(context)

    return done
  }

/** The input of a form that only names its row. */
export const ref = z.object({ id })

/** A host action whose form only names its row (`id`). */
export const byId = (run: (rowId: string) => Done | Promise<Done>) => defineAction({ accept: 'form', input: ref, handler: host(({ id: rowId }) => run(rowId)) })

/** A row that is gone by the time the form arrives. */
export const gone = (what: string): ActionError => new ActionError({ code: 'NOT_FOUND', message: `${what} gibt es nicht mehr.` })

/* ── The public forms ─────────────────────────────────────────────────────── */

const TOO_MANY = 'Zu viele Anfragen. Versuch es in einer Stunde noch einmal.'

/** Throws once this address has sent `max` requests of this kind within the window (an hour unless given). */
export const rateLimited = (key: string, max: number, context: ActionAPIContext, windowSeconds = 3600, message = TOO_MANY): void => {
  if (!rateLimit(key, clientIp(context.request, peerAddress(context), config.TRUSTED_PROXY), max, windowSeconds)) {
    throw new ActionError({ code: 'TOO_MANY_REQUESTS', message })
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

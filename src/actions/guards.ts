/**
 * Who may call an action, and how it answers. Every action is posted as a plain form
 * to the page that shows it (`?_action=<type>.<name>`), and only where that page lists
 * it (`page({ actions })`). Two kinds:
 *
 * - `host()`: the back office. Only on a page under `/admin`, only with a session;
 *   answers where to go next with its note (POST, redirect, GET), and every write
 *   empties the public route cache.
 * - `visitor()`: the public forms. Rate-limited per IP, a filled honeypot gets a
 *   fake success, a `Refusal` reaches the visitor in its own words, and no internal
 *   error is ever shown.
 *
 * A refused input is an `InputError` (the first message per field), any other refusal
 * a `Refusal` with its status; the page renders again with the answer.
 */
import { z, type ZodObject } from 'zod'

import type { Action } from '../http/app'
import { purgePublicCache } from '../http/cache'
import { parseForm } from '../http/forms'
import type { RequestContext } from '../http/route'
import { id } from '@lib/fields'
import { signedIn } from '@server/auth'
import { inBackOffice } from '@server/back-office'
import { config } from '@server/config'
import { clientIp, rateLimit } from '@server/ratelimit'
import { Refusal } from '@server/refusal'

/** What a back-office action answers. */
export interface Done {
  to: string
  /** A key of NOTES in `server/back-office.ts` (or `sent-<n>`); empty for no note. */
  ok: string
}

/* ── The back office ──────────────────────────────────────────────────────── */

/** A back-office action runs only on a page under `/admin`: elsewhere it does not exist. */
export const requireBackOffice = (ctx: RequestContext): void => {
  if (!inBackOffice(ctx.url.pathname)) throw new Refusal('Not found', 404)
}

/** The host's actions: from the back office, and only with a session. Hiding a button is never the check. */
const requireHost = (ctx: RequestContext): void => {
  requireBackOffice(ctx)

  if (!signedIn(ctx.cookies)) throw new Refusal('Bitte melde dich an.', 401)
}

/** Where a back-office write sends the browser: the page it names, with its note. */
export const toDone = ({ to, ok }: Done): { to: string } => ({ to: ok ? `${to}?ok=${ok}` : to })

/** Only for the signed-in host, from the back office; every write empties the public route cache. */
export const host = <S extends ZodObject>(input: S, run: (input: z.output<S>, ctx: RequestContext) => Done | Promise<Done>): Action => ({
  async run(form, ctx) {
    requireHost(ctx)

    const done = await run(parseForm(form, input), ctx)

    purgePublicCache()

    return toDone(done)
  },
})

/** The input of a form that only names its row. */
export const ref = z.object({ id })

/** A host action whose form only names its row (`id`). */
export const byId = (run: (rowId: string) => Done | Promise<Done>): Action => host(ref, ({ id: rowId }) => run(rowId))

/** A row that is gone by the time the form arrives. */
export const gone = (what: string): Refusal => new Refusal(`${what} gibt es nicht mehr.`, 404)

/* ── The public forms ─────────────────────────────────────────────────────── */

const TOO_MANY = 'Zu viele Anfragen. Versuch es in einer Stunde noch einmal.'

/** Refuses once this address has sent `max` requests of this kind within the window (an hour unless given). */
export const rateLimited = (key: string, max: number, ctx: RequestContext, windowSeconds = 3600, message = TOO_MANY): void => {
  if (!rateLimit(key, clientIp(ctx.request, ctx.clientAddress, config.TRUSTED_PROXY), max, windowSeconds)) throw new Refusal(message, 429)
}

interface VisitorForm<S extends ZodObject> {
  input: S
  /** The rate limit's bucket. */
  key: string
  maxPerHour: number
  /** Returns the message for the visitor, or throws a `Refusal` worded for him. */
  run: (input: z.output<S>) => Promise<string>
  /** What a filled honeypot reads. */
  fakeSuccess: (input: z.output<S>) => string
  /** After an accepted submission that changes what the public pages show. */
  changesPublicPages?: boolean
}

/** A public form. */
export const visitor = <S extends ZodObject>(form: VisitorForm<S>): Action => ({
  async run(posted, ctx) {
    const input = parseForm(posted, form.input)

    if ((input as { website?: string | null }).website?.trim()) return { message: form.fakeSuccess(input) }

    rateLimited(form.key, form.maxPerHour, ctx)

    let message: string

    try {
      message = await form.run(input)
    } catch (err) {
      if (err instanceof Refusal) throw err

      // eslint-disable-next-line no-console
      console.error(`[actions] ${form.key} failed`, String(err))
      throw new Refusal('Das Formular konnte nicht verarbeitet werden. Versuch es später noch einmal.', 500)
    }

    if (form.changesPublicPages) purgePublicCache()

    return { message }
  },
})

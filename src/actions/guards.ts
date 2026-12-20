/**
 * Who may write, and how a write answers. Every write is a POST handler at a URL of
 * its own (the route table in src/app.ts), sent by fetch (lib/form.ts) and answered
 * with JSON: `{ to }` where the browser goes next, `{ message }` for the visitor, or
 * `{ error, fields }` (the first message per field) with the refusal's status. Two kinds:
 *
 * - `host()`: the back office. Only with a session (the server's door refuses
 *   without one too); answers where to go next with its note (`?ok=`), and every
 *   write empties the public route cache.
 * - `visitor()`: the public forms. Rate-limited per IP, a filled honeypot gets a
 *   fake success, a `Refusal` reaches the visitor in its own words, and no internal
 *   error is ever shown.
 */
import { z, type ZodObject } from 'zod'

import { purgePublicCache } from '../http/cache'
import { InputError, parseForm } from '../http/forms'
import { type Handler, json, type RequestContext } from '../http/route'
import { id } from '@lib/fields'
import { signedIn } from '@server/auth'
import { config } from '@server/config'
import { clientIp, rateLimit } from '@server/ratelimit'
import { Refusal } from '@server/refusal'

/** What a back-office write answers: the page to show next and its note. */
export interface Done {
  to: string
  /** A key of NOTES in `server/back-office.ts` (or `sent-<n>`); empty for no note. */
  ok: string
}

/** The posted form; a body that is no form reads as an empty one. */
export const formOf = (ctx: RequestContext): Promise<FormData> => ctx.request.formData().catch(() => new FormData())

/** Runs a write and answers with JSON: its result, or the refusal worded for whoever sent it. */
export const respond = async (write: () => Promise<Record<string, string>>): Promise<Response> => {
  try {
    return json(await write())
  } catch (err) {
    if (err instanceof InputError) return json({ error: err.message, fields: err.fields }, 400)

    if (err instanceof Refusal) return json({ error: err.message, fields: {} }, err.status)

    throw err
  }
}

/** Where a back-office write sends the browser: the page it names, with its note. */
export const destination = ({ to, ok }: Done): { to: string } => ({ to: ok ? `${to}?ok=${ok}` : to })

/* ── The back office ──────────────────────────────────────────────────────── */

/** Only for the signed-in host; every write empties the public route cache. Hiding a button is never the check. */
export const host =
  <S extends ZodObject>(input: S, run: (input: z.output<S>, ctx: RequestContext) => Done | Promise<Done>): Handler =>
  (ctx) =>
    respond(async () => {
      if (!signedIn(ctx.cookies)) throw new Refusal('Bitte melde dich an.', 401)

      const done = await run(parseForm(await formOf(ctx), input), ctx)

      purgePublicCache()

      return destination(done)
    })

/** The input of a form that only names its row. */
export const ref = z.object({ id })

/** A host write whose form only names its row (`id`). */
export const byId = (run: (rowId: string) => Done | Promise<Done>): Handler => host(ref, ({ id: rowId }) => run(rowId))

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
export const visitor =
  <S extends ZodObject>(form: VisitorForm<S>): Handler =>
  (ctx) =>
    respond(async () => {
      const input = parseForm(await formOf(ctx), form.input)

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
    })

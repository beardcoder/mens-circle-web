/**
 * The parts every write is built from, all Hono's own. A write is a POST route in a URL
 * table (src/routes/api.ts for the visitors, src/routes/admin/api.ts for the host):
 * its middleware, then a handler that reads `c.req.valid('form')` and answers with
 * what the write in src/actions returns. Sent by fetch (components/shared/Form.tsx), answered with
 * JSON: `{ to }` where the browser goes next, `{ message }` for the visitor, or
 * `{ error, fields }` (the first message per field) with the refusal's status.
 *
 * - `form(schema)`: Hono's validator middleware (hono/validator) on the posted form,
 *   read by the Zod schema. An empty field arrives as `''`, a missing one (an unticked
 *   checkbox) as `undefined`; a refused form answers 400.
 * - `limit(key, max)`: hono-rate-limiter, per address and hour; only accepted writes count.
 * - A refusal is an `HTTPException` with the words for whoever sent the form;
 *   `answerWrite` (the URL tables' `onError`) answers it as JSON and hides every other
 *   error behind a plain German sentence.
 * - `done(to, ok)`: the back office's next page with its note (`?ok=`).
 */
import type { ErrorHandler } from 'hono'
import { HTTPException } from 'hono/http-exception'
import { validator } from 'hono/validator'
import { rateLimiter } from 'hono-rate-limiter'
import { flattenError, z } from 'zod'

import { id } from './fields'
import type { AppEnv } from '@lib/page'
import { config } from '@server/config'
import { clientIp } from '@server/ratelimit'

const CHECK = 'Bitte prüfe die markierten Angaben.'
const TOO_MANY = 'Zu viele Anfragen. Versuch es in einer Stunde noch einmal.'
const FAILED = 'Das Formular konnte nicht verarbeitet werden. Versuch es später noch einmal.'

/** The first message per field of a refused form. */
const fieldsOf = (error: z.ZodError): Record<string, string> => {
  const messages = flattenError(error).fieldErrors as Record<string, string[] | undefined>

  return Object.fromEntries(Object.entries(messages).flatMap(([name, list]) => (list?.[0] ? [[name, list[0]]] : [])))
}

/** The posted form as `schema` reads it, for the handler's `c.req.valid('form')`; refused with the first message per field. */
export const form = <S extends z.ZodType>(schema: S) =>
  validator('form', (value, c) => {
    const parsed = schema.safeParse(value)

    return parsed.success ? (parsed.data as z.output<S>) : c.json({ error: CHECK, fields: fieldsOf(parsed.error) }, 400)
  })

/** At most `max` accepted writes of this kind per address within the window (an hour unless given). */
export const limit = (key: string, max: number, windowMinutes = 60, message = TOO_MANY) =>
  rateLimiter<AppEnv>({
    windowMs: windowMinutes * 60_000,
    limit: max,
    standardHeaders: false,
    skipFailedRequests: true,
    keyGenerator: (c) => `${key}:${clientIp(c, config.TRUSTED_PROXY)}`,
    handler: (c) => c.json({ error: message, fields: {} }, 429),
  })

/** A refusal in the words of whoever sent the form, with its status. */
export const refuse = (status: 400 | 401 | 404 | 409 | 410 | 429 | 502, message: string): HTTPException => new HTTPException(status, { message })

/** A row that is gone by the time the form arrives. */
export const gone = (what: string): HTTPException => refuse(404, `${what} gibt es nicht mehr.`)

/** The write routes' error handler: a refusal as JSON, anything else logged and never shown. */
export const answerWrite: ErrorHandler<AppEnv> = (err, c) => {
  if (err instanceof HTTPException) return err.res ? err.getResponse() : c.json({ error: err.message, fields: {} }, err.status)

  // eslint-disable-next-line no-console
  console.error(`[actions] ${c.req.method} ${c.req.path} failed`, String(err))

  return c.json({ error: FAILED, fields: {} }, 500)
}

/** Where a back-office write sends the browser: the page it names, with its note. */
export const done = (to: string, ok = '') => ({ to: ok ? `${to}?ok=${ok}` : to })

/** A form that only names its row (a hidden `id`). */
export const ref = z.object({ id })

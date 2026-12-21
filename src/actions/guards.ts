/**
 * The parts every write is built from, all Hono's own. A write is a POST route
 * (src/routes/api.ts for the visitors, src/routes/admin/api.ts for the host) with a
 * handler made by `defineHandler`, sent by fetch (lib/form.ts) and answered with JSON:
 * `{ to }` where the browser goes next, `{ message }` for the visitor, or
 * `{ error, fields }` (the first message per field) with the refusal's status.
 *
 * - `write(schema)`: Hono's `defineHandler` with the schema on the posted form (a
 *   Standard Schema, Zod here). An empty field arrives as `''`, a missing one (an
 *   unticked checkbox) as `undefined`. The handler gets the parsed form and returns
 *   its answer as a value.
 * - `limit(key, max)`: hono-rate-limiter, per address and hour; only accepted writes count.
 * - A refusal is an `HTTPException` with the words for whoever sent the form;
 *   `answerWrite` (the write routes' `onError`) turns it and a refused form into JSON
 *   and hides every other error behind a plain German sentence.
 * - `done(to, ok)`: the back office's next page with its note (`?ok=`).
 */
import type { ErrorHandler } from 'hono'
import { createFactory } from 'hono/factory'
import { HTTPException } from 'hono/http-exception'
import { rateLimiter } from 'hono-rate-limiter'
import { z } from 'zod'

import { id } from '@lib/fields'
import type { AppEnv } from '@lib/page'
import { config } from '@server/config'
import { clientIp } from '@server/ratelimit'

const { defineHandler } = createFactory<AppEnv>()

const CHECK = 'Bitte prüfe die markierten Angaben.'
const TOO_MANY = 'Zu viele Anfragen. Versuch es in einer Stunde noch einmal.'
const FAILED = 'Das Formular konnte nicht verarbeitet werden. Versuch es später noch einmal.'

/** A write whose handler gets the posted form as `schema` reads it; a refused form answers 400. */
export const write = <S extends z.ZodType>(schema: S) => defineHandler({ form: schema })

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

/** What `defineHandler` names as the cause of a refused form: the schema's issues per target. */
interface RefusedForm {
  issues: Array<{ issues: ReadonlyArray<{ message: string; path?: ReadonlyArray<PropertyKey | { key: PropertyKey }> }> }>
}

/** The first message per field of a refused form. */
const fieldsOf = ({ issues }: RefusedForm): Record<string, string> => {
  const fields: Record<string, string> = {}

  for (const { message, path } of issues.flatMap((target) => target.issues)) {
    const [first] = path ?? []
    const name = typeof first === 'object' ? String(first.key) : String(first ?? '')

    if (name && !(name in fields)) fields[name] = message
  }

  return fields
}

/** The write routes' error handler: a refusal as JSON, anything else logged and never shown. */
export const answerWrite: ErrorHandler<AppEnv> = (err, c) => {
  if (err instanceof HTTPException) {
    const cause = err.cause as RefusedForm | undefined

    if (err.status === 400 && cause?.issues) return c.json({ error: CHECK, fields: fieldsOf(cause) }, 400)

    return err.res ? err.getResponse() : c.json({ error: err.message, fields: {} }, err.status)
  }

  // eslint-disable-next-line no-console
  console.error(`[actions] ${c.req.method} ${c.req.path} failed`, String(err))

  return c.json({ error: FAILED, fields: {} }, 500)
}

/** Where a back-office write sends the browser: the page it names, with its note. */
export const done = (to: string, ok = '') => ({ to: ok ? `${to}?ok=${ok}` : to })

/** The input of a form that only names its row. */
export const ref = z.object({ id })

/** A host write whose form only names its row (`id`): `run` returns the next page and its note. */
export const byId = (run: (rowId: string) => { to: string; ok: string } | Promise<{ to: string; ok: string }>) =>
  write(ref)(async (_c, { form }) => {
    const { to, ok } = await run(form.id)

    return done(to, ok)
  })

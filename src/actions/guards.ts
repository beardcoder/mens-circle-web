import type { ErrorHandler } from 'hono'
import { createFactory } from 'hono/factory'
import { HTTPException } from 'hono/http-exception'
import { validator } from 'hono/validator'
import { rateLimiter } from 'hono-rate-limiter'
import { flattenError, z } from 'zod'

import type { AppEnv } from '@lib/page'
import { config } from '@server/config'
import { clientIp } from '@server/ratelimit'

const CHECK = 'Bitte prüfe die markierten Angaben.'
const TOO_MANY = 'Zu viele Anfragen. Versuch es in einer Stunde noch einmal.'
const FAILED = 'Das Formular konnte nicht verarbeitet werden. Versuch es später noch einmal.'

const fieldsOf = (error: z.ZodError): Record<string, string> => {
  const messages = flattenError(error).fieldErrors as Record<string, string[] | undefined>

  return Object.fromEntries(Object.entries(messages).flatMap(([name, list]) => (list?.[0] ? [[name, list[0]]] : [])))
}

export const form = <S extends z.ZodType>(schema: S) =>
  validator('form', (value, c) => {
    const parsed = schema.safeParse(value)

    return parsed.success ? (parsed.data as z.output<S>) : c.json({ error: CHECK, fields: fieldsOf(parsed.error) }, 400)
  })

export const limit = (key: string, max: number) =>
  rateLimiter<AppEnv>({
    windowMs: 60 * 60_000,
    limit: max,
    standardHeaders: false,
    skipFailedRequests: true,
    keyGenerator: (c) => `${key}:${clientIp(c, config.TRUSTED_PROXY)}`,
    handler: (c) => c.json({ error: TOO_MANY, fields: {} }, 429),
  })

export const refuse = (status: 404 | 409 | 410 | 502, message: string): HTTPException => new HTTPException(status, { message })

export const gone = (what: string): HTTPException => refuse(404, `${what} gibt es nicht mehr.`)

export const answerWrite: ErrorHandler<AppEnv> = (err, c) => {
  if (err instanceof HTTPException) return err.res ? err.getResponse() : c.json({ error: err.message, fields: {} }, err.status)

  // eslint-disable-next-line no-console
  console.error(`[actions] ${c.req.method} ${c.req.path} failed`, String(err))

  return c.json({ error: FAILED, fields: {} }, 500)
}

export const done = (to: string, ok = '') => ({ to: ok ? `${to}?ok=${ok}` : to })

export const { createHandlers } = createFactory<AppEnv>()

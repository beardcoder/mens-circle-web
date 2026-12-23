import type { MiddlewareHandler } from 'hono'
import { basicAuth } from 'hono/basic-auth'
import { jsxRenderer } from 'hono/jsx-renderer'
import { timingSafeEqual } from 'hono/utils/buffer'
import { rateLimiter } from 'hono-rate-limiter'

import type { AppEnv } from '@lib/page'
import { config } from '@server/config'
import { clientIp } from '@server/ratelimit'
import AdminLayout, { type AdminPageProps } from '@layouts/AdminLayout'

const SIGN_IN = 'Bitte melde dich an.'

const passwordMatches = async (candidate: string): Promise<boolean> => {
  const password = config.ADMIN_PASSWORD

  if (password.length < 12 || !candidate) return false

  if (password.startsWith('$')) return Bun.password.verify(candidate, password).catch(() => false)

  return timingSafeEqual(candidate, password)
}

const NOTES: Record<string, string> = {
  created: 'Der Termin ist angelegt.',
  saved: 'Gespeichert.',
  published: 'Der Termin ist jetzt öffentlich.',
  'published-voice': 'Die Stimme steht jetzt auf der Website.',
  unpublished: 'Der Termin ist wieder ein Entwurf und öffentlich nicht mehr zu sehen.',
  deleted: 'Gelöscht.',
  seated: 'Der Platz ist vergeben.',
  cancelled: 'Abgesagt. Der Platz ist wieder frei.',
  restored: 'Wieder angemeldet.',
  resent: 'Die Bestätigung ist noch einmal rausgegangen.',
}

const noteFor = (code = ''): AdminPageProps['note'] => {
  const sent = /^sent-(\d+)$/.exec(code)?.[1]

  if (sent)
    return { text: sent === '1' ? 'Die Nachricht ist an eine Person rausgegangen.' : `Die Nachricht ist an ${sent} Personen rausgegangen.`, tone: 'success' }

  return NOTES[code] ? { text: NOTES[code], tone: 'success' } : undefined
}

export const middleware: MiddlewareHandler<AppEnv>[] = [
  rateLimiter<AppEnv>({
    windowMs: 15 * 60_000,
    limit: 20,
    skipSuccessfulRequests: true,
    standardHeaders: false,
    keyGenerator: (c) => `admin:${clientIp(c, config.TRUSTED_PROXY)}`,
    handler: (c) => c.text('Zu viele Versuche. Warte eine Viertelstunde.', 429),
  }),
  basicAuth({
    realm: 'Verwaltung',
    verifyUser: (_name, password) => passwordMatches(password),
    invalidUserMessage: (c) => (c.req.method === 'GET' ? SIGN_IN : { error: SIGN_IN, fields: {} }),
  }),
  jsxRenderer(({ children, Layout: _layout, ...page }, c) => (
    <AdminLayout {...(page as AdminPageProps)} note={noteFor(c.req.query('ok'))}>
      {children}
    </AdminLayout>
  )),
]

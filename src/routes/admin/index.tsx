/**
 * The back office under /admin. Hono's basic auth asks for `ADMIN_PASSWORD` (any user
 * name; server/auth.ts), and hono-rate-limiter counts the failed attempts per address.
 * Its pages render in AdminLayout (their own jsxRenderer); its writes sit under
 * /admin/api. Mounted in this order: a fixed path (`/termine/neu`) before the pattern
 * that would take it (`/termine/:id`).
 */
import { Hono } from 'hono'
import { basicAuth } from 'hono/basic-auth'
import { jsxRenderer } from 'hono/jsx-renderer'
import { rateLimiter } from 'hono-rate-limiter'

import type { AppEnv } from '@lib/page'
import { passwordMatches } from '@server/auth'
import { config } from '@server/config'
import { clientIp } from '@server/ratelimit'
import AdminLayout, { type AdminPageProps } from '@layouts/AdminLayout'

import api from './api'
import eventCsv from './event-csv'
import eventEdit from './event-edit'
import eventNew from './event-new'
import event from './event'
import events from './events'
import overview from './overview'
import people from './people'
import person from './person'
import voices from './voices'

const SIGN_IN = 'Bitte melde dich an.'

const admin = new Hono<AppEnv>()

admin.use(
  // Only refused attempts count: 20 per quarter hour and address.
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
    // A page gets the browser's sign-in, a write the refusal its form shows.
    invalidUserMessage: (c) => (c.req.method === 'GET' ? SIGN_IN : { error: SIGN_IN, fields: {} }),
  }),
  jsxRenderer(({ children, Layout: _layout, ...page }) => <AdminLayout {...(page as AdminPageProps)}>{children}</AdminLayout>),
)

admin.route('/', overview)
admin.route('/termine', events)
admin.route('/termine', eventNew)
admin.route('/termine', event)
admin.route('/termine', eventEdit)
admin.route('/termine', eventCsv)
admin.route('/teilnehmer', people)
admin.route('/teilnehmer', person)
admin.route('/stimmen', voices)
admin.route('/api', api)

export default admin

/** Signing in and out of the back office (`actions.session.*`); the sessions live in `server/auth/session.ts`. */
import { ActionError, defineAction } from 'astro:actions'
import { z } from 'astro/zod'

import { requireBackOfficeForm } from '@server/auth/access'
import { config } from '@server/config'
import { clientIp, peerAddress, rateLimit } from '@server/ratelimit'
import { passwordMatches, safeTarget, signIn, signOut } from '@server/auth/session'

import type { Done } from './guards'

export const session = {
  /** Rate-limited per IP; `?weiter=` is where the sign-in was asked for. */
  signIn: defineAction({
    accept: 'form',
    input: z.object({ password: z.string().nullish() }),
    handler: async ({ password }, context): Promise<Done> => {
      requireBackOfficeForm(context)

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
      requireBackOfficeForm(context)
      signOut(context.cookies)

      return { to: '/admin/login', ok: '' }
    },
  }),
}

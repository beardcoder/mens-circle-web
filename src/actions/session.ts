/** Signing in (`POST /admin/login`) and out (`POST /admin/logout`); the sessions live in `server/auth.ts`. */
import { z } from 'zod'

import { parseForm } from '../http/forms'
import type { RequestContext } from '../http/route'
import { passwordMatches, safeTarget, signIn, signOut } from '@server/auth'
import { LOGIN_PATH } from '@server/back-office'
import { Refusal } from '@server/refusal'

import { formOf, rateLimited, respond } from './guards'

const passwordField = z.object({ password: z.string().nullish() })

export const session = {
  /** Rate-limited per IP; `?weiter=` is where the sign-in was asked for. */
  signIn: (ctx: RequestContext) =>
    respond(async () => {
      const { password } = parseForm(await formOf(ctx), passwordField)

      rateLimited('admin-login', 10, ctx, 900, 'Zu viele Versuche. Warte eine Viertelstunde.')

      if (!(await passwordMatches(password ?? ''))) throw new Refusal('Das Passwort stimmt nicht.', 401)

      signIn(ctx.cookies, ctx.url.protocol === 'https:' || ctx.site.protocol === 'https:')

      return { to: safeTarget(ctx.url.searchParams.get('weiter')) }
    }),

  signOut: (ctx: RequestContext) =>
    respond(async () => {
      signOut(ctx.cookies)

      return { to: LOGIN_PATH }
    }),
}

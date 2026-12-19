/** Signing in and out of the back office (`session.*`); the sessions live in `server/auth.ts`. */
import { z } from 'zod'

import type { Action } from '../http/app'
import { parseForm } from '../http/forms'
import { passwordMatches, safeTarget, signIn, signOut } from '@server/auth'
import { LOGIN_PATH } from '@server/back-office'
import { Refusal } from '@server/refusal'

import { rateLimited, requireBackOffice, toDone } from './guards'

const passwordField = z.object({ password: z.string().nullish() })

export const session = {
  /** Rate-limited per IP; `?weiter=` is where the sign-in was asked for. */
  signIn: {
    async run(form, ctx) {
      requireBackOffice(ctx)

      const { password } = parseForm(form, passwordField)

      rateLimited('admin-login', 10, ctx, 900, 'Zu viele Versuche. Warte eine Viertelstunde.')

      if (!(await passwordMatches(password ?? ''))) throw new Refusal('Das Passwort stimmt nicht.', 401)

      signIn(ctx.cookies, ctx.url.protocol === 'https:' || ctx.site.protocol === 'https:')

      return toDone({ to: safeTarget(ctx.url.searchParams.get('weiter')), ok: '' })
    },
  } satisfies Action,

  signOut: {
    async run(_form, ctx) {
      requireBackOffice(ctx)
      signOut(ctx.cookies)

      return toDone({ to: LOGIN_PATH, ok: '' })
    },
  } satisfies Action,
}

import { getActionContext, isInputError } from 'astro:actions'
import { defineMiddleware } from 'astro:middleware'
import type { APIContext } from 'astro'

import { cacheControlForRoute } from '@lib/cache-policy'
import { CHECK_FIELDS } from '@lib/server/admin'
import { startScheduler } from '@lib/server/scheduler'
import { signedIn } from '@lib/server/session'

/** Adds the policy unless the route set its own; copies immutable (redirect) responses. */
const withCacheControl = (response: Response, value: string): Response => {
  if (response.headers.has('Cache-Control')) return response

  try {
    response.headers.set('Cache-Control', value)

    return response
  } catch {
    const headers = new Headers(response.headers)

    headers.set('Cache-Control', value)

    return new Response(response.body, { status: response.status, statusText: response.statusText, headers })
  }
}

const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS'])

/**
 * The origin check for every write, the back office included, on top of Astro's own
 * (`security.checkOrigin`, which lets a request without an `Origin` pass): a write
 * that names no origin or another site's is refused before any action or page sees
 * it. It accepts the public origin (`context.url`) and the host the request was sent to.
 */
const crossSiteWrite = (request: Request, url: URL): boolean => {
  if (SAFE_METHODS.has(request.method)) return false

  const origin = request.headers.get('origin')

  if (!origin) return true

  if (origin === url.origin) return false

  return URL.canParse(origin) ? new URL(origin).host !== request.headers.get('host') : true
}

const ADMIN = /^\/admin(?:\/|$)/
const LOGIN = '/admin/login'
const PRIVATE = { 'Cache-Control': 'private, no-store' }

/**
 * Runs a back-office action (`actions.admin.*`, `src/actions/admin.ts`): only as a
 * plain form on a page under `/admin`, never over `/_actions`. A write that went
 * through redirects to the page it names with its note (POST, redirect, GET); a
 * refused one renders the page it was posted from again, with the message
 * (`locals.actionError`) and, for its fields, `Astro.getActionResult()`.
 */
const runAdminAction = async (context: APIContext): Promise<Response | undefined> => {
  const { action, setActionResult, serializeActionResult } = getActionContext(context)

  if (!action?.name.startsWith('admin.')) return undefined

  if (action.calledFrom !== 'form' || !ADMIN.test(context.url.pathname)) return new Response('Not found', { status: 404, headers: PRIVATE })

  const result = await action.handler()

  if (!result.error) {
    const { to, ok } = result.data as { to: string; ok: string }

    return withCacheControl(context.redirect(ok ? `${to}?ok=${ok}` : to, 303), PRIVATE['Cache-Control'])
  }

  context.locals.actionError = isInputError(result.error) ? CHECK_FIELDS : result.error.message
  setActionResult(action.name, serializeActionResult(result))

  return undefined
}

/**
 * The CSRF guard, the back office's door and its actions, and the cache policy of rendered
 * responses. Runs inside the route cache (a hit is served with the headers it
 * stored) and only for matched routes: unknown paths render the 404 page without it.
 */
export const onRequest = defineMiddleware(async (context, next) => {
  const { pathname } = context.url

  // Images are optimised at build time; the server never runs sharp on request.
  if (import.meta.env.PROD && pathname === '/_image') return new Response(null, { status: 404 })

  if (!context.isPrerendered) startScheduler()

  if (crossSiteWrite(context.request, context.url)) {
    return new Response('Cross-site POST form submissions are forbidden', {
      status: 403,
      headers: PRIVATE,
    })
  }

  // Everything under /admin but the sign-in itself needs a session.
  if (ADMIN.test(pathname) && pathname !== LOGIN && !signedIn(context.cookies)) {
    if (!SAFE_METHODS.has(context.request.method)) return new Response('Nicht angemeldet', { status: 401, headers: PRIVATE })

    return withCacheControl(context.redirect(`${LOGIN}?weiter=${encodeURIComponent(pathname)}`, 302), PRIVATE['Cache-Control'])
  }

  const answered = await runAdminAction(context)

  if (answered) return answered

  return withCacheControl(await next(), cacheControlForRoute(pathname))
})

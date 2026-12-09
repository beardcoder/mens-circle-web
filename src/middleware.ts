import { getActionContext, isInputError } from 'astro:actions'
import { defineMiddleware } from 'astro:middleware'
import type { APIContext } from 'astro'

import { cacheControlForRoute } from '@lib/cache-policy'
import { signedIn } from '@server/auth'
import { CHECK_FIELDS, inBackOffice, LOGIN_PATH, noteFor } from '@server/back-office'
import { startScheduler } from '@server/scheduler'

import type { Done } from './actions/guards'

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

const PRIVATE = { 'Cache-Control': 'private, no-store' }

/**
 * Runs an action posted as a form from a page under `/admin` (the host's actions,
 * `host()` in `actions/guards.ts`, which also refuses them anywhere else). A write
 * that went through redirects to the page it names with its note (POST, redirect,
 * GET); a refused one renders the page it was posted from again, with the message
 * (`locals.note`) and, for its fields, `Astro.getActionResult()`. A page rendered
 * after a redirect gets the note its `?ok=` names.
 */
const runBackOfficeAction = async (context: APIContext): Promise<Response | undefined> => {
  const { action, setActionResult, serializeActionResult } = getActionContext(context)

  if (action?.calledFrom !== 'form') {
    context.locals.note = noteFor(context.url.searchParams.get('ok') ?? '')

    return undefined
  }

  const result = await action.handler()

  if (!result.error) {
    const { to, ok } = result.data as Done

    return new Response(null, { status: 303, headers: { Location: ok ? `${to}?ok=${ok}` : to, ...PRIVATE } })
  }

  context.locals.note = { text: isInputError(result.error) ? CHECK_FIELDS : result.error.message, tone: 'error' }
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
  if (inBackOffice(pathname) && pathname !== LOGIN_PATH && !signedIn(context.cookies)) {
    if (!SAFE_METHODS.has(context.request.method)) return new Response('Nicht angemeldet', { status: 401, headers: PRIVATE })

    return new Response(null, { status: 302, headers: { Location: `${LOGIN_PATH}?weiter=${encodeURIComponent(pathname)}`, ...PRIVATE } })
  }

  const answered = inBackOffice(pathname) ? await runBackOfficeAction(context) : undefined

  if (answered) return answered

  return withCacheControl(await next(), cacheControlForRoute(pathname))
})

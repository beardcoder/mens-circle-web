/**
 * The site as one `fetch` handler (server.ts runs it on Bun.serve; tests call it
 * directly). In order: the build's and public files, the canonical path (no trailing
 * slash) and retired URLs, the origin check on every write, the back office's door,
 * then the route: an endpoint answers itself; a page loads and renders on GET, and on
 * POST runs the action its form names (`?_action=`) first. Public answers may come
 * from the route cache; every response leaves with the security headers.
 */
import { cacheControlForRoute } from '@lib/cache-policy'
import { type PageContext, renderView } from '@lib/jsx'

import { Cookies } from './cookies'
import { InputError, typedValues } from './forms'
import { type CacheState, cached, currentGeneration, refreshOnce, store, toResponse } from './cache'
import type { Endpoint, Page, Posted, RequestContext, Route } from './route'
import { crossSiteWrite, securityHeaders } from './security'
import type { StaticFiles } from './static'

/** A write a page's form may post; it answers where to go next, or a message for the page. */
export interface Action {
  run: (form: FormData, ctx: RequestContext) => Promise<{ to: string } | { message: string }>
}

/** A refusal worded for whoever asked, with its HTTP status (the shape of server/refusal.ts). */
interface Refused {
  message: string
  status: number
}

export interface AppOptions {
  routes: Record<string, Route>
  /** Retired paths → their new place (`:param` carried over), answered with 301. */
  redirects: Record<string, string>
  /** The page every unknown path renders, with status 404. */
  notFound: Page
  /** The action a form names, if any has that name. */
  action: (name: string) => Action | undefined
  /** Whether a refused action's error is worded for the visitor (`Refusal`). */
  isRefusal: (error: unknown) => error is Refused
  /** The back office: its paths, its sign-in page, and whether the request carries a session. */
  backOffice: { owns: (pathname: string) => boolean; loginPath: string; signedIn: (cookies: Cookies) => boolean }
  files: StaticFiles
  site: URL
  csp: string
  analytics: PageContext['analytics']
}

interface Compiled {
  pattern: RegExp
  names: string[]
  route: Route
}

const compile = (path: string): { pattern: RegExp; names: string[] } => {
  const names: string[] = []
  const source = path.replace(/[.]/g, '\\.').replace(/:(\w+)/g, (_, name: string) => {
    names.push(name)

    return '([^/]+)'
  })

  return { pattern: new RegExp(`^${source}$`), names }
}

const match = (table: Compiled[], pathname: string): { route: Route; params: Record<string, string> } | undefined => {
  for (const { pattern, names, route } of table) {
    const found = pattern.exec(pathname)

    if (!found) continue

    try {
      return { route, params: Object.fromEntries(names.map((name, i) => [name, decodeURIComponent(found[i + 1])])) }
    } catch {
      return undefined
    }
  }

  return undefined
}

const PRIVATE = 'private, no-store'

const html = (body: string, ctx: RequestContext): Response => {
  ctx.headers.set('Content-Type', 'text/html; charset=utf-8')

  return new Response(`<!DOCTYPE html>${body}`, { status: ctx.status, headers: ctx.headers })
}

const wantsJson = (request: Request): boolean => (request.headers.get('accept') ?? '').includes('application/json')

export const createApp = (options: AppOptions) => {
  const table: Compiled[] = Object.entries(options.routes).map(([path, route]) => ({ ...compile(path), route }))
  const redirects = Object.entries(options.redirects).map(([from, to]) => ({ ...compile(from), to }))

  const context = (request: Request, url: URL, params: Record<string, string>, clientAddress: string | undefined): RequestContext => ({
    request,
    url,
    params,
    cookies: new Cookies(request.headers.get('cookie')),
    clientAddress,
    site: options.site,
    status: 200,
    headers: new Headers(),
    publicCache: false,
  })

  /** A page's GET: its view model, then its view; or the `Response` its load answered. */
  const render = async (page: Page, ctx: RequestContext): Promise<Response> => {
    const data = await page.load(ctx)

    if (data instanceof Response) return data

    return html(
      renderView({ url: ctx.url, site: ctx.site, analytics: options.analytics }, () => page.view(data, { url: ctx.url, site: ctx.site, form: ctx.form })),
      ctx,
    )
  }

  /** Runs the action the form names; a redirect, JSON for a form sent by script, or the page rendered with the answer. */
  const post = async (page: Page, ctx: RequestContext): Promise<Response> => {
    const name = ctx.url.searchParams.get('_action') ?? ''
    const action = page.actions.includes(name as never) ? options.action(name) : undefined

    if (!action) return new Response('Not found', { status: 404 })

    const form = await ctx.request.formData().catch(() => new FormData())
    const values = typedValues(form)
    let posted: Posted

    try {
      const answer = await action.run(form, ctx)

      if ('to' in answer) {
        ctx.headers.set('Location', answer.to)

        return new Response(null, { status: 303, headers: ctx.headers })
      }

      posted = { action: name, values, ok: true, message: answer.message }
    } catch (err) {
      if (err instanceof InputError) posted = { action: name, values, ok: false, status: 400, error: err.message, fields: err.fields }
      else if (options.isRefusal(err)) posted = { action: name, values, ok: false, status: err.status, error: err.message, fields: {} }
      else throw err
    }

    ctx.headers.set('Cache-Control', PRIVATE)

    if (wantsJson(ctx.request)) {
      const body = posted.ok ? { message: posted.message } : { error: posted.error, fields: posted.fields }

      return Response.json(body, { status: posted.ok ? 200 : posted.status, headers: ctx.headers })
    }

    ctx.form = posted
    ctx.status = posted.ok ? 200 : posted.status

    return render(page, ctx)
  }

  const answer = async (route: Route, ctx: RequestContext): Promise<Response> => {
    const method = ctx.request.method

    if (route.kind === 'endpoint') {
      const handler = route[method as keyof Omit<Endpoint, 'kind'>] ?? (method === 'HEAD' ? route.GET : undefined)

      return handler ? handler(ctx) : new Response(null, { status: 405, headers: { Allow: 'GET, HEAD' } })
    }

    if (method === 'POST') return post(route, ctx)

    if (method === 'GET' || method === 'HEAD') return render(route, ctx)

    return new Response(null, { status: 405, headers: { Allow: 'GET, HEAD, POST' } })
  }

  /** A GET or HEAD a route may answer from the route cache, refreshed in the background once stale. */
  const answerCached = async (route: Route, ctx: RequestContext, run: () => RequestContext): Promise<Response> => {
    const path = ctx.url.pathname
    const head = ctx.request.method === 'HEAD'
    const hit = cached(path)

    const fill = async (current: RequestContext, state: CacheState): Promise<Response> => {
      const since = currentGeneration()
      const response = await answer(route, current)

      if (!current.publicCache || response.status !== 200) return response

      return toResponse(await store(path, response, since), state, head)
    }

    if (!hit) return fill(ctx, 'MISS')

    if (hit.state === 'STALE') refreshOnce(path, async () => void (await fill(run(), 'MISS')))

    return toResponse(hit.entry, hit.state, head)
  }

  /** What is answered before any route: files, the canonical path, retired URLs and writes from elsewhere. */
  const preflight = (request: Request, url: URL): Response | undefined => {
    const { pathname } = url
    const file = options.files.serve(request, pathname)

    if (file) return file

    if (pathname.length > 1 && pathname.endsWith('/')) {
      return new Response(null, { status: 301, headers: { Location: `${pathname.replace(/\/+$/, '') || '/'}${url.search}` } })
    }

    for (const { pattern, names, to } of redirects) {
      const found = pattern.exec(pathname)

      if (found)
        return new Response(null, { status: 301, headers: { Location: names.reduce((target, name, i) => target.replace(`:${name}`, found[i + 1]), to) } })
    }

    if (crossSiteWrite(request, options.site)) {
      return new Response('Cross-site POST form submissions are forbidden', { status: 403, headers: { 'Cache-Control': PRIVATE } })
    }

    return undefined
  }

  /** Everything under /admin but the sign-in itself needs a session: a page asks for it, a write is refused. */
  const door = (ctx: RequestContext): Response | undefined => {
    const { backOffice } = options
    const { pathname } = ctx.url

    if (!backOffice.owns(pathname) || pathname === backOffice.loginPath || backOffice.signedIn(ctx.cookies)) return undefined

    if (ctx.request.method !== 'GET' && ctx.request.method !== 'HEAD')
      return new Response('Nicht angemeldet', { status: 401, headers: { 'Cache-Control': PRIVATE } })

    return new Response(null, {
      status: 302,
      headers: { Location: `${backOffice.loginPath}?weiter=${encodeURIComponent(pathname)}`, 'Cache-Control': PRIVATE },
    })
  }

  const handle = async (request: Request, clientAddress: string | undefined): Promise<{ response: Response; cookies?: Cookies }> => {
    const url = new URL(request.url)
    const early = preflight(request, url)

    if (early) return { response: early }

    const found = match(table, url.pathname)

    if (!found) {
      const ctx = context(request, url, {}, clientAddress)

      ctx.status = 404

      return { response: await render(options.notFound, ctx) }
    }

    const ctx = context(request, url, found.params, clientAddress)
    const closed = door(ctx)

    if (closed) return { response: closed }

    const read = request.method === 'GET' || request.method === 'HEAD'
    const response = read ? await answerCached(found.route, ctx, () => context(request, url, found.params, clientAddress)) : await answer(found.route, ctx)

    return { response, cookies: ctx.cookies }
  }

  /** Security headers, the default cache policy and the session cookie onto whatever the route answered. */
  const finish = (response: Response, pathname: string, cookies?: Cookies): Response => {
    const headers = new Headers(response.headers)

    for (const [name, value] of Object.entries(securityHeaders(options.csp))) {
      if (!headers.has(name)) headers.set(name, value)
    }

    if (!headers.has('Cache-Control')) headers.set('Cache-Control', cacheControlForRoute(pathname))

    for (const cookie of cookies?.headers ?? []) headers.append('Set-Cookie', cookie)

    return new Response(response.body, { status: response.status, statusText: response.statusText, headers })
  }

  return {
    async fetch(request: Request, clientAddress?: string): Promise<Response> {
      const { pathname } = new URL(request.url)

      try {
        const { response, cookies } = await handle(request, clientAddress)

        return finish(response, pathname, cookies)
      } catch (err) {
        // eslint-disable-next-line no-console
        console.error(`[server] ${request.method} ${pathname} failed`, err)

        return finish(
          new Response('Internal Server Error', { status: 500, headers: { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store' } }),
          pathname,
        )
      }
    },
  }
}

export type App = ReturnType<typeof createApp>

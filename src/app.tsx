/**
 * The site as one Hono app. Every area is a Hono app of its own, mounted at its path
 * (`app.route`): the pages and files in src/routes, the visitors' writes under /api
 * (routes/api.ts), the back office under /admin (routes/admin, behind basic auth).
 * Around them only Hono's middleware: the request context, security headers, the
 * CSRF check on every write, the page cache (hono/cache), ETags, the files of the
 * build and of public/. `vite` serves this module in development
 * (@hono/vite-dev-server); server.ts serves it with Bun in production.
 */
import { fileURLToPath } from 'node:url'

import { serveStatic } from '@hono/bun'
import { Hono } from 'hono'
import { cache } from 'hono/cache'
import { contextStorage } from 'hono/context-storage'
import { etag } from 'hono/etag'
import { HTTPException } from 'hono/http-exception'
import { jsxRenderer } from 'hono/jsx-renderer'
import { secureHeaders } from 'hono/secure-headers'
import { trimTrailingSlash } from 'hono/trailing-slash'

import type { AppEnv } from '@lib/page'
import { provideCaches } from '@server/cache-storage'
import { analytics, config } from '@server/config'
import SiteLayout, { type SitePageProps } from '@layouts/SiteLayout'

import { contentSecurityPolicy, sameSiteWrites } from './security'
import about from './routes/about'
import admin from './routes/admin'
import api from './routes/api'
import apiEvents from './routes/api-events'
import cancel from './routes/cancel'
import datenschutz from './routes/datenschutz'
import event from './routes/event'
import eventFlyer from './routes/event-flyer'
import events from './routes/events'
import health from './routes/health'
import home from './routes/home'
import impressum from './routes/impressum'
import llms from './routes/llms'
import nextFlyer from './routes/next-flyer'
import notFound from './routes/not-found'
import share from './routes/share'
import sitemaps from './routes/sitemaps'

/**
 * The `Cache-Control` of every answer unless a route sets its own: the build's hashed
 * files are immutable, public pages and files are revalidated (ETag) before reuse, the
 * back office and the signed cancel links are never stored, nor is an answer to a write.
 */
const IMMUTABLE = 'public, max-age=31536000, immutable'
const REVALIDATE = 'public, max-age=0, must-revalidate'
const NO_STORE = 'private, no-store'
const PRIVATE = /^\/(?:admin|anmeldung)(?:\/|$)/

export const cacheControlForRoute = (pathname: string): string => (PRIVATE.test(pathname) ? NO_STORE : REVALIDATE)

/** The public pages a crawler may index, in the sitemap. */
export const sitemapPaths = ['/', '/event', '/warum-ich-den-maennerkreis-leite', '/teile-deine-erfahrung', '/impressum', '/datenschutz']

/** What the page cache keeps: the public pages and files, five minutes each, emptied by every write. */
const cachedPaths = [...sitemapPaths, '/event/:slug', '/event/:slug/flyer.pdf', '/api/public/events/*', '/llms.txt', '/sitemap-*']

/** Retired URLs: where they live now (301). */
const redirects: Record<string, string> = {
  '/events': '/event',
  '/events/:slug': '/event/:slug',
  '/ueber-uns': '/#abend',
  '/home': '/',
  '/atemuebung': '/',
  '/atemuebung/app': '/',
  // Crawlers that guess /sitemap.xml are sent to the index.
  '/sitemap.xml': '/sitemap-index.xml',
  // Where the form for the dates by mail posted without JavaScript.
  '/newsletter': '/event#benachrichtigung',
}

const PAGE_CACHE = 'pages'

// The project, or /$bunfs/root in the compiled executable: dist/ and public/ sit there.
const root = fileURLToPath(new URL('..', import.meta.url))
const site = new URL(config.APP_URL)
const tracking = analytics()

provideCaches()

const app = new Hono<AppEnv>()

app.use(contextStorage(), async (c, next) => {
  c.set('site', site)
  c.set('analytics', tracking)
  await next()
})
app.use(
  secureHeaders({
    contentSecurityPolicy: contentSecurityPolicy(tracking?.origin),
    xFrameOptions: 'DENY',
    referrerPolicy: 'strict-origin-when-cross-origin',
    permissionsPolicy: { camera: [], microphone: [], geolocation: [], payment: [], usb: [] },
    // Webmail loads the mail fonts from here (/fonts/mail); Cloudflare sets HSTS.
    crossOriginResourcePolicy: false,
    strictTransportSecurity: false,
    // A route's own header stands (the cancel page sends no referrer at all).
    overwrite: false,
  }),
)
app.use(sameSiteWrites(site))
app.use(trimTrailingSlash())
app.use(async (c, next) => {
  await next()

  if (c.req.method === 'POST') c.header('Cache-Control', NO_STORE)
  else if (!c.res.headers.has('Cache-Control')) c.header('Cache-Control', cacheControlForRoute(c.req.path))
})
app.get('*', etag())
// Every accepted write empties the page cache.
app.post('*', async (c, next) => {
  await next()

  if (c.res.ok) await caches.delete(PAGE_CACHE)
})
app.use(jsxRenderer(({ children, Layout: _layout, ...page }) => <SiteLayout {...(page as SitePageProps)}>{children}</SiteLayout>))

const pageCache = cache({ cacheName: PAGE_CACHE, wait: true, keyGenerator: (c) => c.req.path })

for (const path of cachedPaths) app.get(path, pageCache)

app.use('/assets/*', serveStatic({ root: `${root}dist`, onFound: (_path, c) => c.header('Cache-Control', IMMUTABLE) }))
// The mails' two faces, for webmail and listmonk's browser view on other origins.
app.use(
  '/fonts/mail/*',
  serveStatic({
    root: `${root}src/assets`,
    rewriteRequestPath: (path) => path.replace('/fonts/mail/', '/mail/'),
    onFound: (_path, c) => {
      c.header('Access-Control-Allow-Origin', '*')
      c.header('Cache-Control', 'public, max-age=604800, stale-while-revalidate=2592000')
    },
  }),
)

for (const [from, to] of Object.entries(redirects)) {
  app.get(from, (c) => c.redirect(to.replace(':slug', encodeURIComponent(c.req.param('slug') ?? '')), 301))
}

app.route('/', home)
app.route('/event', events)
app.route('/event', event)
app.route('/event', eventFlyer)
app.route('/warum-ich-den-maennerkreis-leite', about)
app.route('/teile-deine-erfahrung', share)
app.route('/impressum', impressum)
app.route('/datenschutz', datenschutz)
app.route('/anmeldung/absagen', cancel)
app.route('/flyer.pdf', nextFlyer)
app.route('/api/public/events', apiEvents)
app.route('/api', api)
app.route('/health', health)
app.route('/llms.txt', llms)
app.route('/', sitemaps(sitemapPaths))
app.route('/admin', admin)

app.get('*', serveStatic({ root: `${root}public`, onFound: (_path, c) => c.header('Cache-Control', REVALIDATE) }))

app.notFound((c) => (c.req.method === 'GET' || c.req.method === 'HEAD' ? notFound(c) : c.text('Not Found', 404)))
app.onError((err, c) => {
  if (err instanceof HTTPException) return err.getResponse()

  // eslint-disable-next-line no-console
  console.error(`[server] ${c.req.method} ${c.req.path} failed`, err)

  return c.text('Internal Server Error', 500)
})

export default app

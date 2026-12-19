/**
 * The site: every URL and the module that answers it (`src/routes`), the retired
 * URLs, and the server's parts put together (`http/app.ts`). A route is listed before
 * a pattern that would also match it (`/admin/termine/neu` before `/admin/termine/:id`).
 * Nothing opens or reads on import: the files, the database and the clock start with
 * `createSite()`.
 */
import { useAssets } from '@lib/assets'
import { signedIn } from '@server/auth'
import { inBackOffice, LOGIN_PATH } from '@server/back-office'
import { analytics, config } from '@server/config'
import { Refusal } from '@server/refusal'

import { actionNamed } from './actions'
import { createApp } from './http/app'
import type { Route } from './http/route'
import { contentSecurityPolicy } from './http/security'
import type { StaticFiles } from './http/static'
import adminEvent from './routes/admin/event'
import adminEventCsv from './routes/admin/event-csv'
import adminEventEdit from './routes/admin/event-edit'
import adminEventNew from './routes/admin/event-new'
import adminEvents from './routes/admin/events'
import adminLogin from './routes/admin/login'
import adminOverview from './routes/admin/overview'
import adminPeople from './routes/admin/people'
import adminPerson from './routes/admin/person'
import adminVoices from './routes/admin/voices'
import about from './routes/about'
import { eventCalendar, eventJson } from './routes/api-events'
import cancel from './routes/cancel'
import datenschutz from './routes/datenschutz'
import event from './routes/event'
import eventFlyer from './routes/event-flyer'
import events from './routes/events'
import health from './routes/health'
import home from './routes/home'
import impressum from './routes/impressum'
import llms from './routes/llms'
import mailFonts from './routes/mail-fonts'
import newsletter from './routes/newsletter'
import nextFlyer from './routes/next-flyer'
import notFound from './routes/not-found'
import share from './routes/share'
import { eventSitemap, pageSitemap, sitemapIndex } from './routes/sitemaps'

/** The public pages a crawler may index; the sitemap lists those marked `sitemap: true`. */
const pages = {
  '/': home,
  '/event': events,
  '/event/:slug': event,
  '/warum-ich-den-maennerkreis-leite': about,
  '/teile-deine-erfahrung': share,
  '/impressum': impressum,
  '/datenschutz': datenschutz,
  '/anmeldung/absagen': cancel,
  '/newsletter': newsletter,
} satisfies Record<string, Route>

const sitemapPaths = Object.entries(pages)
  .filter(([path, route]) => route.kind === 'page' && route.sitemap && !path.includes(':'))
  .map(([path]) => path)

export const routes: Record<string, Route> = {
  ...pages,
  '/event/:slug/flyer.pdf': eventFlyer,
  '/flyer.pdf': nextFlyer,
  '/api/public/events/:slug': eventJson,
  '/api/public/events/:slug/ics': eventCalendar,
  '/fonts/mail/:font': mailFonts,
  '/health': health,
  '/llms.txt': llms,
  '/sitemap-index.xml': sitemapIndex,
  '/sitemap-0.xml': pageSitemap(sitemapPaths),
  '/sitemap-events.xml': eventSitemap,

  '/admin': adminOverview,
  '/admin/login': adminLogin,
  '/admin/termine': adminEvents,
  '/admin/termine/neu': adminEventNew,
  '/admin/termine/:id': adminEvent,
  '/admin/termine/:id/bearbeiten': adminEventEdit,
  '/admin/termine/:id/teilnehmer.csv': adminEventCsv,
  '/admin/teilnehmer': adminPeople,
  '/admin/teilnehmer/:id': adminPerson,
  '/admin/stimmen': adminVoices,
}

/** Retired URLs: where they live now. */
export const redirects: Record<string, string> = {
  '/events': '/event',
  '/events/:slug': '/event/:slug',
  '/ueber-uns': '/#abend',
  '/home': '/',
  '/atemuebung': '/',
  '/atemuebung/app': '/',
  // Crawlers that guess /sitemap.xml are sent to the index.
  '/sitemap.xml': '/sitemap-index.xml',
}

/** The whole site as a `fetch` handler, serving `files` (http/static.ts). */
export const createSite = (files: StaticFiles) => {
  const site = new URL(config.APP_URL)
  const tracking = analytics()

  if (files.manifest) useAssets(files.manifest)

  return createApp({
    routes,
    redirects,
    notFound,
    action: actionNamed,
    isRefusal: (error): error is Refusal => error instanceof Refusal,
    backOffice: { owns: inBackOffice, loginPath: LOGIN_PATH, signedIn },
    files,
    site,
    csp: contentSecurityPolicy(tracking?.origin),
    analytics: tracking,
  })
}

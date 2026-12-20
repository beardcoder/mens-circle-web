/**
 * The site: every URL and its handlers (pages in `src/routes`, writes in
 * `src/actions`), the retired URLs, and the server's parts put together
 * (`http/app.ts`). Bun.serve matches the paths; an exact path wins over a pattern.
 * Nothing opens or reads on import: the files, the database and the clock start with
 * `createSite()`.
 */
import { useAssets } from '@lib/assets'
import { signedIn } from '@server/auth'
import { inBackOffice, LOGIN_PATH } from '@server/back-office'
import { analytics, config } from '@server/config'

import { event as eventWrites } from './actions/events'
import { message } from './actions/messages'
import { newsletter } from './actions/newsletter'
import { participant } from './actions/participants'
import { registration } from './actions/registrations'
import { session } from './actions/session'
import { testimonial } from './actions/testimonials'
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
import nextFlyer from './routes/next-flyer'
import notFound from './routes/not-found'
import share from './routes/share'
import { eventSitemap, pageSitemap, sitemapIndex } from './routes/sitemaps'

/** The public pages a crawler may index, in the sitemap. */
const sitemapPaths = ['/', '/event', '/warum-ich-den-maennerkreis-leite', '/teile-deine-erfahrung', '/impressum', '/datenschutz']

/**
 * Every URL and its handlers. GET answers a page (src/routes) or a file, JSON, XML;
 * POST is a write (src/actions), sent by fetch and answered with JSON.
 */
export const routes: Record<string, Route> = {
  '/': home,
  '/event': events,
  '/event/:slug': event,
  '/warum-ich-den-maennerkreis-leite': about,
  '/teile-deine-erfahrung': share,
  '/impressum': impressum,
  '/datenschutz': datenschutz,
  '/anmeldung/absagen': cancel,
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

  // The visitors' writes.
  '/api/anmeldung': { POST: registration.register },
  '/api/absage': { POST: registration.cancelByLink },
  '/api/newsletter': { POST: newsletter.subscribe },
  '/api/stimme': { POST: testimonial.submit },

  '/admin': adminOverview,
  '/admin/login': { ...adminLogin, POST: session.signIn },
  '/admin/logout': { POST: session.signOut },
  '/admin/termine': adminEvents,
  '/admin/termine/neu': adminEventNew,
  '/admin/termine/:id': adminEvent,
  '/admin/termine/:id/bearbeiten': adminEventEdit,
  '/admin/termine/:id/teilnehmer.csv': adminEventCsv,
  '/admin/teilnehmer': adminPeople,
  '/admin/teilnehmer/:id': adminPerson,
  '/admin/stimmen': adminVoices,

  // The host's writes: each form names its row (`id`) in the body.
  '/admin/api/termin/anlegen': { POST: eventWrites.create },
  '/admin/api/termin/speichern': { POST: eventWrites.update },
  '/admin/api/termin/veroeffentlichen': { POST: eventWrites.publish },
  '/admin/api/termin/zurueckziehen': { POST: eventWrites.unpublish },
  '/admin/api/termin/loeschen': { POST: eventWrites.remove },
  '/admin/api/termin/nachricht': { POST: message.send },
  '/admin/api/anmeldung/anlegen': { POST: registration.add },
  '/admin/api/anmeldung/absagen': { POST: registration.cancel },
  '/admin/api/anmeldung/wiederherstellen': { POST: registration.restore },
  '/admin/api/anmeldung/notiz': { POST: registration.note },
  '/admin/api/anmeldung/bestaetigung': { POST: registration.resend },
  '/admin/api/anmeldung/loeschen': { POST: registration.remove },
  '/admin/api/teilnehmer/speichern': { POST: participant.update },
  '/admin/api/teilnehmer/loeschen': { POST: participant.remove },
  '/admin/api/stimme/anlegen': { POST: testimonial.create },
  '/admin/api/stimme/speichern': { POST: testimonial.update },
  '/admin/api/stimme/veroeffentlichen': { POST: testimonial.publish },
  '/admin/api/stimme/zurueckziehen': { POST: testimonial.unpublish },
  '/admin/api/stimme/loeschen': { POST: testimonial.remove },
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
  // Where the form for the dates by mail posted without JavaScript.
  '/newsletter': '/event#benachrichtigung',
}

/** The whole site as Bun.serve options (`routes`, `fetch`, `error`), serving `files` (http/static.ts). */
export const createSite = (files: StaticFiles) => {
  const site = new URL(config.APP_URL)
  const tracking = analytics()

  if (files.manifest) useAssets(files.manifest)

  return createApp({
    routes,
    redirects,
    notFound,
    backOffice: { owns: inBackOffice, loginPath: LOGIN_PATH, signedIn },
    files,
    site,
    csp: contentSecurityPolicy(tracking?.origin),
    analytics: tracking,
  })
}

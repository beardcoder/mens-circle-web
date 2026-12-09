/**
 * Production HTML regression checks. Run after build; all data lives in a disposable
 * site (sandbox.ts).
 */
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { join } from 'node:path'

import { createSandbox, root } from './sandbox'

const sandbox = await createSandbox('pages')

process.env.CANCEL_LINK_SECRET = 'pages-check-secret-of-at-least-32-characters'

const ADMIN_PASSWORD = 'pages-check-password'

// The sandbox has already loaded the configuration, so the secret is set on it as well.
const { config } = await import('../src/server/config')

config.CANCEL_LINK_SECRET = process.env.CANCEL_LINK_SECRET

const { cancelUrlFor } = await import('../src/features/registrations/server/cancel-link')

/** The signed cancel link: GET shows, POST cancels once, anything else is refused privately. */
async function checkCancelLink(origin: string): Promise<void> {
  const bogus = await fetch(`${origin}/anmeldung/absagen?token=forged.token`)
  const bogusHtml = await bogus.text()

  assert.equal(bogus.status, 404)
  assert.equal(bogus.headers.get('cache-control'), 'private, no-store')
  assert.match(bogusHtml, /noindex/)
  assert.match(bogusHtml, /Der Absagelink funktioniert nicht/)

  const link = new URL(await cancelUrlFor('cancel-me', '2099-01-01'))
  const page = await fetch(`${origin}${link.pathname}${link.search}`)

  assert.equal(page.status, 200)
  assert.equal(page.headers.get('referrer-policy'), 'no-referrer')
  assert.match(await page.text(), /Anmeldung absagen\?/)

  assert.match(await fetch(`${origin}${link.pathname}${link.search}`).then((r) => r.text()), /action="\?_action=registration.cancelByLink"/)

  const post = () =>
    fetch(`${origin}/anmeldung/absagen?_action=registration.cancelByLink`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded', Origin: origin, 'Sec-Fetch-Site': 'same-origin' },
      body: new URLSearchParams({ token: link.searchParams.get('token')! }),
    }).then((r) => r.text())

  assert.match(await post(), /Du hast abgesagt/)
  assert.match(await post(), /Der Platz wurde schon freigegeben/)
}

async function withServer(check: (origin: string) => Promise<void>): Promise<void> {
  const reservation = Bun.serve({ hostname: '127.0.0.1', port: 0, fetch: () => new Response() })
  const port = reservation.port!

  await reservation.stop(true)

  const child = Bun.spawn([process.execPath, '--no-env-file', join(root, 'server.ts')], {
    cwd: sandbox.dir,
    env: {
      PATH: process.env.PATH,
      NODE_ENV: 'test',
      HOST: '127.0.0.1',
      PORT: String(port),
      CANCEL_LINK_SECRET: process.env.CANCEL_LINK_SECRET,
      DATABASE_PATH: sandbox.dbFile,
      ADMIN_PASSWORD,
    },
    stdout: 'ignore',
    stderr: 'pipe',
  })

  const errors = new Response(child.stderr).text()
  const origin = `http://127.0.0.1:${port}`

  try {
    let ready = false

    for (let attempt = 0; attempt < 100; attempt++) {
      if (
        await fetch(`${origin}/favicon.svg`)
          .then((r) => r.ok)
          .catch(() => false)
      ) {
        ready = true
        break
      }

      if (child.exitCode !== null) throw new Error(await errors)

      await Bun.sleep(50)
    }

    assert(ready, 'Production server did not start')
    await check(origin)
  } finally {
    child.kill()
    await child.exited
    await errors
  }
}

async function readPage(origin: string, path: string, status = 200): Promise<string> {
  const response = await fetch(`${origin}${path}`)
  const html = await response.text()

  assert.equal(response.status, status, `${path}: expected ${status}`)

  if (status === 503) assert.equal(response.headers.has('X-Astro-Cache'), false)

  assert.match(response.headers.get('cache-control') ?? '', status === 503 ? /no-store/ : /must-revalidate/)
  assert(!html.includes('<astro-island'), `${path}: public content must not hydrate`)
  assert(!html.includes('as="fetch"'), `${path}: no client data preload`)
  assert(!html.includes('PRIVATE'), `${path}: unpublished data must stay private`)
  assert.match(html, /rel="stylesheet"/, 'Shared CSS should be cacheable')
  assert.match(html, /<script type="speculationrules">/, `${path}: prefetch through speculation rules`)
  assert(!/<script[^>]+src="[^"]*\/page\.[^"]+\.js"/.test(html), `${path}: no prefetch script`)

  return html
}

/** Headers every response carries. */
function checkHeaders(path: string, headers: Headers): string {
  const csp = headers.get('content-security-policy') ?? ''

  assert.equal(headers.get('x-content-type-options'), 'nosniff', path)
  assert.match(headers.get('referrer-policy') ?? '', /strict-origin-when-cross-origin|no-referrer/, path)
  assert.match(headers.get('permissions-policy') ?? '', /camera=\(\)/, path)
  assert.match(csp, /frame-ancestors 'none'/, path)

  return csp
}

/**
 * The page CSP: a <meta> on prerendered pages, a header on rendered ones, whose
 * script-src holds the hash of every inline script and never 'unsafe-inline'.
 */
async function checkSecurity(origin: string, path: string): Promise<void> {
  const response = await fetch(`${origin}${path}`, { redirect: 'manual' })
  const html = await response.text()
  const csp = checkHeaders(path, response.headers)

  if (!html.includes('<html')) return

  const meta = /<meta http-equiv="content-security-policy" content="([^"]*)"/.exec(html)?.[1]
  const policy = meta ?? csp.split(/,\s*(?=default-src)/).find((p) => /script-src/.test(p) && /sha256/.test(p))

  assert(policy, `${path}: page CSP`)
  assert.match(policy, /default-src 'self'/)
  assert(!/script-src[^;]*'unsafe-inline'/.test(policy), `${path}: no inline scripts allowed wholesale`)

  for (const script of html.matchAll(/<script(?![^>]*\bsrc=)([^>]*)>([\s\S]*?)<\/script>/g)) {
    if (/ld\+json/.test(script[1])) continue

    const hash = `'sha256-${createHash('sha256').update(script[2]).digest('base64')}'`

    assert(policy.includes(hash), `${path}: inline script ${script[2].slice(0, 40)} lacks its hash`)
  }
}

/** The registration is a server-rendered form that also works without JavaScript. */
async function checkRegistration(origin: string, eventId: string): Promise<void> {
  const page = await readPage(origin, '/event/testabend')

  assert.match(page, /<form id="register" method="post" action="\?_action=registration\.register"/)
  assert.match(page, /Über den Link in der Mail kannst du bei Bedarf absagen\./)

  const post = (body: Record<string, string>) =>
    fetch(`${origin}/event/testabend?_action=registration.register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded', Origin: origin, 'Sec-Fetch-Site': 'same-origin' },
      body: new URLSearchParams(body),
    })

  const invalid = await post({ event_id: eventId, first_name: 'Ohne', last_name: '', email: 'kaputt' })
  const invalidHtml = await invalid.text()

  assert.equal(invalid.status, 400)
  assert.equal(invalid.headers.get('cache-control'), 'private, no-store', 'an answer to a POST is never cached')
  assert.match(invalidHtml, /Bitte gib deinen Nachnamen an\./)
  assert.match(invalidHtml, /value="Ohne"/, 'what was typed stays')

  const valid = await post({
    event_id: eventId,
    first_name: 'Ohne',
    last_name: 'Skript',
    email: 'noscript@example.invalid',
    privacy: 'on',
  })

  assert.equal(valid.status, 200)
  assert.match(await valid.text(), /Anmeldung bestätigt/)
}

/** The back office: closed without a session, private, and working through plain forms once signed in. */
async function checkAdmin(origin: string): Promise<void> {
  for (const path of ['/admin', '/admin/termine', '/admin/termine/open', '/admin/termine/open/teilnehmer.csv', '/admin/teilnehmer', '/admin/stimmen']) {
    const closed = await fetch(`${origin}${path}`, { redirect: 'manual' })

    assert.equal(closed.status, 302, `${path}: needs a sign-in`)
    assert.match(closed.headers.get('location') ?? '', /^\/admin\/login\?weiter=/)
    assert.equal(closed.headers.get('cache-control'), 'private, no-store')
  }

  const form = (body: Record<string, string>, cookie = '') => ({
    method: 'POST',
    redirect: 'manual' as const,
    headers: { 'Content-Type': 'application/x-www-form-urlencoded', Origin: origin, 'Sec-Fetch-Site': 'same-origin', Cookie: cookie },
    body: new URLSearchParams(body),
  })

  /** A host action (`<type>.<name>`), posted as its form does from the page at `path`. */
  const act = (path: string, action: string, body: Record<string, string>, cookie = '') =>
    fetch(`${origin}${path}${path.includes('?') ? '&' : '?'}_action=${action}`, form(body, cookie))

  assert.equal((await act('/admin/termine/open', 'event.unpublish', { id: 'open' })).status, 401, 'no write without a session')
  assert.equal((await act('/admin/login', 'event.unpublish', { id: 'open' })).status, 401, 'nor from the sign-in page')
  assert.equal((await fetch(`${origin}/_actions/event.unpublish`, form({ id: 'open' }))).status, 404, 'never over /_actions')
  assert.equal((await act('/event', 'event.unpublish', { id: 'open' })).status, 404, 'nor from a public page')
  assert.equal((await act('/admin/login', 'session.signIn', { password: 'wrong-password' })).status, 401)

  const login = await act('/admin/login?weiter=%2Fadmin%2Ftermine', 'session.signIn', { password: ADMIN_PASSWORD })

  assert.equal(login.status, 303)
  assert.equal(login.headers.get('location'), '/admin/termine', 'back to where the sign-in was asked for')
  const setCookie = login.headers.get('set-cookie') ?? ''

  assert.match(setCookie, /HttpOnly/i)
  assert.match(setCookie, /SameSite=Lax/i)
  const cookie = setCookie.split(';')[0]
  const get = (path: string) => fetch(`${origin}${path}`, { headers: { Cookie: cookie }, redirect: 'manual' })

  const overview = await get('/admin')
  const overviewHtml = await overview.text()

  assert.equal(overview.status, 200)
  assert.equal(overview.headers.get('cache-control'), 'private, no-store')
  assert.equal(overview.headers.has('X-Astro-Cache'), false, 'the back office never enters the route cache')
  assert.match(overviewHtml, /noindex/)
  assert.match(overviewHtml, /Nächster Abend/)
  assert.match(overviewHtml, /PRIVATE EVENT|1\. März 2099/, 'drafts are listed for the host')
  assert.match(overviewHtml, /action="\?_action=session\.signOut"/)

  // A new evening: prefilled from the latest one; a refusal keeps what was typed; created as a draft, then published.
  const blank = await get('/admin/termine/neu').then((r) => r.text())

  assert.match(blank, /name="start_time"[^>]*value="19:00"|value="19:00"[^>]*name="start_time"/)
  const evening = { title: 'Neuer Abend', event_date: '2099-04-01', start_time: '19:00', end_time: '21:30', max_participants: '2', city: 'Straubing' }
  const refused = await act('/admin/termine/neu', 'event.create', { ...evening, event_date: '2099-02-30' }, cookie)
  const refusedHtml = await refused.text()

  assert.equal(refused.status, 400)
  assert.match(refusedHtml, /Bitte wähle einen Tag\./)
  assert.match(refusedHtml, /value="Neuer Abend"/, 'what was typed stays')
  const created = await act('/admin/termine/neu', 'event.create', evening, cookie)

  assert.equal(created.status, 303)
  const eventPath = new URL(created.headers.get('location') ?? '', origin).pathname
  const eventId = eventPath.split('/').at(-1)!

  assert.equal((await fetch(`${origin}/event/neuer-abend-2099-04-01`, { redirect: 'manual' })).status, 302, 'a draft is not public')
  assert.match((await act(eventPath, 'event.publish', { id: eventId }, cookie)).headers.get('location') ?? '', /ok=published/)
  assert.equal((await fetch(`${origin}/event/neuer-abend-2099-04-01`)).status, 200, 'published and live at once')

  // Seat someone by hand, then read the list and the CSV.
  const add = { event: eventId, first_name: 'Hand', last_name: 'Eingetragen', email: 'hand@example.invalid', phone: '0170 1234567' }

  assert.match((await act(eventPath, 'registration.add', add, cookie)).headers.get('location') ?? '', /ok=seated/)
  const twice = await act(eventPath, 'registration.add', add, cookie)

  assert.equal(twice.status, 409)
  assert.match(await twice.text(), /Diese Adresse ist für den Abend schon angemeldet\./)
  const detail = await get(eventPath).then((r) => r.text())

  assert.match(detail, /Hand Eingetragen/)
  assert.match(detail, /href="tel:\+491701234567"/)
  assert.match(detail, /1 von 2 belegt/)
  const csv = await get(`${eventPath}/teilnehmer.csv`)

  assert.match(csv.headers.get('content-type') ?? '', /text\/csv/)
  assert.match(await csv.text(), /"Hand";"Eingetragen";"hand@example\.invalid"/)
  assert.match(await get('/admin/teilnehmer?q=hand').then((r) => r.text()), /Hand Eingetragen/)

  // Voices: publishing the waiting one puts it on the home page at once.
  assert.match(await get('/admin/stimmen').then((r) => r.text()), /PRIVATE QUOTE/)
  assert.match((await act('/admin/stimmen', 'testimonial.publish', { id: 'hidden' }, cookie)).headers.get('location') ?? '', /ok=published-voice/)
  assert.match(await fetch(origin).then((r) => r.text()), /PRIVATE QUOTE/)
  assert.equal((await act('/admin/stimmen', 'testimonial.unpublish', { id: 'hidden' }, cookie)).status, 303)

  // Deleting the evening takes its list along; signing out closes the door.
  assert.equal((await act(`${eventPath}/bearbeiten`, 'event.remove', { id: eventId }, cookie)).status, 303)
  assert.doesNotMatch(await get('/admin/teilnehmer').then((r) => r.text()), /Hand Eingetragen/)
  assert.equal((await act('/admin', 'session.signOut', {}, cookie)).headers.get('location'), '/admin/login')
  assert.equal((await get('/admin')).status, 302)
}

/** The portrait and the stylesheet are hashed build files; nothing is transformed on request. */
async function checkAssets(origin: string, home: string): Promise<void> {
  const image = /<img[^>]+src="([^"]+)"/.exec(home)?.[1] ?? ''

  assert(image.startsWith('/assets/'), 'Home portrait must be a build asset, not /_image')
  const portrait = await fetch(new URL(image, origin))

  assert.equal(portrait.status, 200)
  assert.match(portrait.headers.get('cache-control') ?? '', /immutable/)
  await portrait.arrayBuffer()
  assert(!home.includes('/_image'), 'SSR pages must not use the on-demand image endpoint')
  assert.equal((await fetch(`${origin}/_image?href=${encodeURIComponent(image)}&w=300&f=webp`)).status, 404)

  const css = /rel="stylesheet"[^>]*href="([^"]+)"/.exec(home)?.[1] ?? /href="([^"]+)"[^>]*rel="stylesheet"/.exec(home)?.[1]

  assert(css, 'Shared CSS must be present')
  const asset = await fetch(new URL(css, origin))

  assert.match(asset.headers.get('cache-control') ?? '', /max-age=31536000.*immutable/)
  await asset.arrayBuffer()
  const etag = asset.headers.get('etag')

  assert(etag, 'Node static server should provide ETags')
  assert.equal((await fetch(new URL(css, origin), { headers: { 'If-None-Match': etag } })).status, 304)
}

try {
  // An empty database: an empty schedule.
  await withServer(async (origin) => {
    for (const path of ['/', '/event']) {
      const html = await readPage(origin, path)

      if (path === '/') {
        assert.doesNotMatch(html, /Platz reservieren/)
        assert.match(html, /Schreib, wie du den Abend erlebt hast/)
        assert.match(html, /Der Termin steht noch aus/)
        assert.match(html, /Für neue Termine eintragen/)
      } else {
        assert.match(html, /Der nächste Termin steht noch aus/)
        assert.match(html, /Termine per E-Mail erhalten/)
      }
    }
  })

  sandbox.seed({
    events: [
      { id: 'open', slug: 'testabend', day: '2099-01-01', seats: 8, city: 'Straubing', description: 'Ein Abend.\n\n- Ankommen\n- Runde' },
      { id: 'full', slug: 'voll', day: '2099-02-01', seats: 1 },
      { id: 'draft', slug: 'private', day: '2099-03-01', seats: 8, draft: true, title: 'PRIVATE EVENT' },
    ],
    registrations: [
      { id: 'cancel-me', event: 'open', first: 'Gast', last: 'Test', email: 'guest@example.invalid' },
      { id: 'seated', event: 'full', first: 'Sitz', last: 'Test', email: 'seat@example.invalid' },
    ],
    testimonials: [
      { id: 'approved', quote: 'Eine freigegebene Erfahrung.', name: 'Testteilnehmer' },
      { id: 'long', quote: 'Eine längere Erfahrung. '.repeat(25).trim() },
      { id: 'hidden', quote: 'PRIVATE QUOTE', draft: true },
    ],
  })

  const openId = 'open'

  await withServer(async (origin) => {
    const first = await fetch(origin)

    assert.equal(first.headers.get('X-Astro-Cache'), 'MISS')
    await first.text()
    const cached = await fetch(origin)

    assert.equal(cached.headers.get('X-Astro-Cache'), 'HIT')
    await cached.text()
    const personalized = await fetch(origin, { headers: { Cookie: 'test=1' } })

    assert.equal(personalized.headers.get('X-Astro-Cache'), 'HIT')
    await personalized.text()
    const queried = await fetch(`${origin}/?nocache=${Date.now()}`)

    assert.equal(queried.headers.get('X-Astro-Cache'), 'HIT', 'A query string must not bypass or fragment the cache')
    await queried.text()
    const hot = await fetch(origin)

    assert.equal(
      hot.headers.get('content-length'),
      String((await hot.arrayBuffer()).byteLength),
      'A repeated hit is served as bytes, not as a stream (server.ts)',
    )
    const home = await readPage(origin, '/')
    const overview = await readPage(origin, '/event')

    assert.match(home, /<title>Männerkreis in Straubing \| Männerkreis Niederbayern<\/title>/)
    assert.match(overview, /<title>Männerkreis Straubing \| Termine und Anmeldung<\/title>/)
    assert.match(home, /1\. Januar 2099/)
    assert.match(home, /Platz reservieren/)
    assert.match(home, /Eine freigegebene Erfahrung/)
    // Every voice is read in full; nothing folds behind a click.
    assert.match(home, /(Eine längere Erfahrung\. ?){25}/)
    assert.doesNotMatch(home, /<details class="group\/quote"/)
    assert.match(overview, /data-state="full"/)
    assert.match(overview, /Ausgebucht/)
    assert.match(overview, /href="\/event\/testabend"/)

    await checkAssets(origin, home)

    for (const path of ['/', '/event', '/event/testabend', '/impressum', '/admin/login', '/favicon.svg']) {
      await checkSecurity(origin, path)
    }

    await checkCancelLink(origin)
    await checkRegistration(origin, openId)

    // The calendar file iOS opens: a real URL, text/calendar, inline, linked from the page.
    const eventHtml = await fetch(`${origin}/event/testabend`).then((r) => r.text())

    assert.match(eventHtml, /href="\/api\/public\/events\/testabend\/ics"/)
    assert(!eventHtml.includes('data:text/calendar'), 'no data: link, iOS Safari cannot open it')
    const ics = await fetch(`${origin}/api/public/events/testabend/ics`)

    assert.equal(ics.status, 200)
    assert.equal(ics.headers.get('content-type'), 'text/calendar; charset=utf-8')
    assert.match(ics.headers.get('content-disposition') ?? '', /^inline; filename="maennerkreis-testabend\.ics"$/)
    assert.match(await ics.text(), /BEGIN:VEVENT[\s\S]*URL;VALUE=URI:https?:\/\/[^\r]+\/event\/testabend/)

    const flyer = await fetch(`${origin}/event/testabend/flyer.pdf`)

    assert.equal(flyer.status, 200)
    assert.equal(flyer.headers.get('content-type'), 'application/pdf')
    assert.equal(new TextDecoder().decode((await flyer.arrayBuffer()).slice(0, 4)), '%PDF')
    assert.match(eventHtml, /href="\/event\/testabend\/flyer\.pdf"/)

    const nextFlyer = await fetch(`${origin}/flyer.pdf`, { redirect: 'manual' })

    assert.equal(nextFlyer.status, 302)
    assert.match(nextFlyer.headers.get('location') ?? '', /\/event\/testabend\/flyer\.pdf$/)

    const json = await fetch(`${origin}/api/public/events/testabend`)

    assert.equal(json.status, 200)
    assert.equal(json.headers.get('X-Astro-Cache'), 'MISS')
    assert.equal((await json.json()).availableSpots, 7, 'the seat taken without JavaScript')
    assert.equal((await fetch(`${origin}/api/public/events/testabend`)).headers.get('X-Astro-Cache'), 'HIT')
    const missing = await fetch(`${origin}/api/public/events/private`)

    assert.equal(missing.status, 404)
    assert.equal(missing.headers.get('cache-control'), 'no-store')
    assert.equal((await fetch(`${origin}/api/public/events`)).status, 404)

    for (const font of ['big-shoulders-display.woff2', 'public-sans.woff2']) {
      const response = await fetch(`${origin}/fonts/mail/${font}`, { headers: { Origin: 'https://listmonk.example' } })

      assert.equal(response.status, 200)
      assert.equal(response.headers.get('Access-Control-Allow-Origin'), '*')
      assert.equal(response.headers.get('Content-Type'), 'font/woff2')
      assert((await response.arrayBuffer()).byteLength > 1000)
    }

    assert.equal((await fetch(`${origin}/fonts/mail/not-a-font.woff2`)).status, 404)
    assert.equal((await fetch(`${origin}/fonts/mail/cormorant-500.woff2`)).status, 404, 'the retired mail fonts are gone')
    assert.equal((await fetch(`${origin}/health`, { method: 'HEAD' })).status, 200)
    assert.match(eventHtml, /<p>Ein Abend\.<\/p><ul><li>Ankommen<\/li><li>Runde<\/li><\/ul>/, 'the description as paragraphs and a list')
    await checkAdmin(origin)

    const retired = await fetch(`${origin}/atemuebung`, { redirect: 'manual' })

    assert.equal(retired.status, 301)
    assert.equal(new URL(retired.headers.get('location') ?? '', origin).pathname, '/')
    const crossSite = await fetch(`${origin}/_actions/registration.register`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
        Origin: 'https://evil.example',
        'Sec-Fetch-Site': 'cross-site',
      },
      body: '',
    })

    assert.equal(crossSite.status, 403)
    const sameSite = await fetch(`${origin}/_actions/registration.register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded', Origin: origin, 'Sec-Fetch-Site': 'same-origin' },
      body: '',
    })

    assert.equal(sameSite.status, 400, 'Same-site Action POST must reach input validation')
    const redirect = await fetch(`${origin}/events`, { redirect: 'manual' })

    assert([301, 302, 308].includes(redirect.status))
    assert.match(redirect.headers.get('location') ?? '', /\/event$/)

    const sitemap = await fetch(`${origin}/sitemap-0.xml`).then((r) => r.text())

    const paths = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map((match) => new URL(match[1]).pathname)

    assert(paths.includes('/'))
    assert(paths.includes('/event'))

    for (const path of ['/impressum', '/datenschutz', '/teile-deine-erfahrung']) {
      assert(paths.includes(path), `${path} is public and belongs in the sitemap`)
    }

    assert(!paths.some((path) => path.startsWith('/admin')))

    const events = await fetch(`${origin}/sitemap-events.xml`).then((r) => r.text())

    assert.match(events, /\/event\/testabend</)
    assert.doesNotMatch(events, /\/event\/private</)

    console.info(`Public HTML: home ${Buffer.byteLength(home)} bytes, overview ${Buffer.byteLength(overview)} bytes; zero hydrated islands.`)
  })

  // A malformed disposable database exercises unavailable-data states on a fresh server/cache.
  sandbox.breakTable('testimonials')

  await withServer(async (origin) => {
    const response = await fetch(origin)
    const html = await response.text()

    assert.equal(response.status, 200, 'A failed quote read must not hide available events')
    assert.equal(response.headers.get('cache-control'), 'no-store')
    assert.match(html, /1\. Januar 2099/)
    assert.match(html, /Die Erfahrungsberichte laden gerade nicht/)
  })

  sandbox.breakTable('events')

  await withServer(async (origin) => {
    for (const path of ['/', '/event']) {
      const html = await readPage(origin, path, 503)

      assert.match(html, /Die Termine konnten gerade nicht geladen werden/)
      assert.match(html, /Seite neu laden/)
      assert.doesNotMatch(html, /Termin steht noch aus/)
    }
  })

  // A database the server cannot read fails the health probe instead of reporting ok.
  await withServer(async (origin) => {
    for (const method of ['GET', 'HEAD']) {
      const health = await fetch(`${origin}/health`, { method })

      assert.equal(health.status, 503, `${method} /health without a database`)
      assert.equal(health.headers.get('cache-control'), 'no-store')
    }
  })

  console.info('Public page checks passed: empty, scheduled, full, private, unavailable, images, sitemap, security and health.')
} finally {
  await sandbox.remove()
}

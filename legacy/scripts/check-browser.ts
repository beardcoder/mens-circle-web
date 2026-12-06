/**
 * Browser checks against the built server (run after `bun run build`): every page
 * loads in Chromium without console errors (CSP included), axe finds nothing serious
 * or critical in light and dark, and the interactive pieces work: phone menu, mode
 * toggle, calendar popover, registration with and without JavaScript, newsletter,
 * testimonial and the back office on a phone. listmonk is a local fake; the site is a
 * disposable sandbox. Screenshots land in `dist/browser-shots/` (a CI artifact).
 */
import assert from 'node:assert/strict'
import { mkdir, readFile } from 'node:fs/promises'
import { join } from 'node:path'

import { type Browser, type BrowserContext, chromium, devices, type Page } from 'playwright'

import { createSandbox, root } from './sandbox'

const sandbox = await createSandbox('browser')
const shots = new URL('../dist/browser-shots/', import.meta.url).pathname
const axeSource = await readFile(new URL('../node_modules/axe-core/axe.min.js', import.meta.url), 'utf8')

sandbox.seed({
  events: [
    {
      id: 'open',
      slug: 'testabend',
      day: '2099-01-01',
      seats: 2,
      location: 'Gemeindehaus',
      street: 'Teststraße 1',
      postalCode: '94315',
      city: 'Straubing',
      description: 'Ein Abend im Kreis.',
    },
    { id: 'full', slug: 'voll', day: '2099-02-01', seats: 1 },
    { id: 'past', slug: 'vorbei', day: '2020-02-01', seats: 8 },
  ],
  registrations: [{ id: 'seated', event: 'full', first: 'Sitz', last: 'Test', email: 'seat@example.invalid' }],
  testimonials: [
    { id: 'tom', quote: 'Ein ruhiger, ehrlicher Abend.', name: 'Tom' },
    { id: 'waiting', quote: 'Ich war zum ersten Mal da und komme wieder.', name: 'Jan', draft: true },
  ],
})

const ADMIN_PASSWORD = 'browser-check-password'

/** listmonk, faked: every call succeeds. */
const listmonk = Bun.serve({
  hostname: '127.0.0.1',
  port: 0,
  fetch: (request) => Response.json(new URL(request.url).pathname === '/api/subscribers' ? { data: { id: 1 } } : { data: true }),
})

const reservation = Bun.serve({ hostname: '127.0.0.1', port: 0, fetch: () => new Response() })
const port = reservation.port!

await reservation.stop(true)

const server = Bun.spawn([process.execPath, '--no-env-file', join(root, 'server.ts')], {
  cwd: sandbox.dir,
  env: {
    PATH: process.env.PATH,
    NODE_ENV: 'test',
    HOST: '127.0.0.1',
    PORT: String(port),
    CANCEL_LINK_SECRET: 'browser-check-secret-of-at-least-32-characters',
    DATABASE_PATH: sandbox.dbFile,
    ADMIN_PASSWORD,
    LISTMONK_URL: `http://127.0.0.1:${listmonk.port}`,
    LISTMONK_API_USER: 'test',
    LISTMONK_API_TOKEN: 'test',
    LISTMONK_LIST_IDS: '1',
  },
  stdout: 'ignore',
  stderr: 'pipe',
})

const origin = `http://127.0.0.1:${port}`

const problems: string[] = []

/** Console errors and page errors, CSP violations among them. */
const watch = (page: Page, label: string): void => {
  page.on('console', (message) => {
    if (message.type() === 'error' && !/status of 4\d\d/.test(message.text())) {
      problems.push(`${label}: ${message.text().slice(0, 300)}`)
    }
  })
  page.on('pageerror', (error) => problems.push(`${label}: ${error.message}`))
}

/** axe on the current state of the page; serious and critical findings fail. */
async function axe(page: Page, label: string): Promise<void> {
  // Evaluated, not injected as a <script>: the page's CSP would (rightly) refuse it.
  await page.evaluate(axeSource)
  const violations = await page.evaluate(async () => {
    // @ts-expect-error axe is injected above
    const result = await window.axe.run(document, { resultTypes: ['violations'] })

    return (result.violations as { id: string; impact: string; nodes: { target: string[] }[] }[])
      .filter((v) => v.impact === 'serious' || v.impact === 'critical')
      .map((v) => `${v.id} (${v.impact}): ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`)
  })

  for (const violation of violations) problems.push(`${label}: axe ${violation}`)
}

const PAGES = [
  '/',
  '/event',
  '/event/testabend',
  '/event/voll',
  '/event/vorbei',
  '/teile-deine-erfahrung',
  '/warum-ich-den-maennerkreis-leite',
  '/impressum',
  '/datenschutz',
  '/gibt-es-nicht',
]

async function pages(browser: Browser): Promise<void> {
  for (const scheme of ['light', 'dark'] as const) {
    const context = await browser.newContext({ colorScheme: scheme, reducedMotion: 'reduce' })
    const page = await context.newPage()

    watch(page, scheme)

    for (const path of PAGES) {
      await page.goto(`${origin}${path}`, { waitUntil: 'networkidle' })
      await axe(page, `${scheme} ${path}`)
      await page.screenshot({
        path: join(shots, `${scheme}${path.replaceAll('/', '_') || '_home'}.png`),
        fullPage: true,
      })
    }

    await context.close()
  }
}

async function interactions(browser: Browser): Promise<void> {
  const phone: BrowserContext = await browser.newContext({ ...devices['Pixel 7'], reducedMotion: 'reduce' })
  const page = await phone.newPage()

  watch(page, 'phone')

  // Phone menu: a modal dialog that Escape closes.
  await page.goto(origin, { waitUntil: 'networkidle' })
  await page.click('[data-nav-open]')
  assert(await page.evaluate(() => document.querySelector('dialog')?.open), 'the phone menu opens')
  await axe(page, 'phone menu')
  await page.keyboard.press('Escape')
  assert(!(await page.evaluate(() => document.querySelector('dialog')?.open)), 'Escape closes the menu')

  // Mode toggle in the footer pins the choice.
  await page.locator('footer [data-mode-option="dark"]').click()
  assert.equal(await page.evaluate(() => document.documentElement.dataset.mode), 'dark')
  await page.reload({ waitUntil: 'networkidle' })
  assert.equal(await page.evaluate(() => document.documentElement.dataset.modeResolved), 'dark', 'the pin survives')

  // Calendar popover on an event page.
  await page.goto(`${origin}/event/testabend`, { waitUntil: 'networkidle' })
  await page.setViewportSize({ width: 320, height: 680 })
  const date = page.locator('#header time')
  assert(!(await date.isVisible()))
  await page.locator('#header a[href="#anmeldung"]:visible').click()
  await date.waitFor()
  assert.equal(await date.innerText(), '01.01.2099')
  assert(!(await page.locator('[data-event-dock]').isVisible()))
  assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
  await page.screenshot({ path: join(shots, 'mobile-registration.png') })
  await page.evaluate(() => scrollTo({ top: 0, behavior: 'instant' }))
  await date.waitFor({ state: 'hidden' })
  await page.locator('[popovertarget="calendar-modal"]').first().click()
  assert(await page.locator('#calendar-modal').isVisible(), 'the calendar popover opens')
  await axe(page, 'calendar popover')
  await page.keyboard.press('Escape')

  // Registration with JavaScript: answered in place.
  assert.equal(await page.locator('#anmeldung [data-seat-text]').innerText(), 'Noch 2 Plätze frei')
  await page.fill('#register-first_name', 'Erik')
  await page.fill('#register-last_name', 'Browser')
  await page.fill('#register-email', 'erik@example.invalid')
  await page.check('#register input[name="privacy"]')
  await page.click('#register button[type="submit"]')
  await page.waitForSelector('#register-status[data-tone="success"]')

  assert.equal(await page.locator('#anmeldung [data-seat-text]').innerText(), 'Noch 1 Platz frei')

  // Newsletter and testimonial.
  await page.goto(`${origin}/event`, { waitUntil: 'networkidle' })
  const newsletter = page.locator('form[data-form="newsletter"]').first()

  await newsletter.locator('input[name="email"]').fill('news@example.invalid')
  await newsletter.locator('button[type="submit"]').click()
  await page.waitForSelector('[data-form-status][data-tone="success"]')
  await page.goto(`${origin}/teile-deine-erfahrung`, { waitUntil: 'networkidle' })
  await page.fill('#quote', 'Ein Abend, an dem ich einfach zuhören durfte.')
  await page.check('#testimonial input[name="privacy"]')
  await page.click('#testimonial button[type="submit"]')
  await page.waitForSelector('#testimonial-status[data-tone="success"]')
  await phone.close()

  // Registration without JavaScript: the page answers the POST.
  const noScript = await browser.newContext({ javaScriptEnabled: false, reducedMotion: 'reduce' })
  const plain = await noScript.newPage()

  await plain.goto(`${origin}/event/testabend`)
  await plain.fill('#register-first_name', 'Ohne')
  await plain.fill('#register-last_name', 'Skript')
  await plain.fill('#register-email', 'plain@example.invalid')
  await plain.check('#register input[name="privacy"]')
  await Promise.all([plain.waitForLoadState('load'), plain.click('#register button[type="submit"]')])
  assert.match(await plain.content(), /Anmeldung bestätigt/)
  await plain.goto(`${origin}/event/testabend`)
  assert.equal(await plain.locator('#anmeldung [data-seat-text]').innerText(), 'Ausgebucht')
  await noScript.close()

  await backOffice(browser)
}

/** The back office on a phone and on a desktop: sign in, every page clean, an evening created and filled. */
async function backOffice(browser: Browser): Promise<void> {
  const admin = await browser.newContext({ ...devices['iPhone 13'], reducedMotion: 'reduce' })
  const page = await admin.newPage()
  const shot = (name: string) => page.screenshot({ path: join(shots, `admin-${name}.png`), fullPage: true })

  watch(page, 'admin')
  await page.goto(`${origin}/admin`)
  assert.match(page.url(), /\/admin\/login\?weiter=/)
  await axe(page, 'admin login')
  await page.fill('#login-password', ADMIN_PASSWORD)
  await Promise.all([page.waitForURL(`${origin}/admin`), page.click('button[type="submit"]')])
  await axe(page, 'admin overview')
  await shot('overview-phone')

  // A new evening from the suggestion: only the day is checked, then created and published.
  await page.click('text=Neuen Termin anlegen')
  assert.equal(await page.inputValue('#event-start_time'), '19:00')
  await page.goto(`${origin}/admin/termine/neu?von=open`)
  assert.equal(await page.inputValue('#event-location'), 'Gemeindehaus', 'prefilled from the copied evening')
  await axe(page, 'admin new event')
  await shot('event-form-phone')
  await page.fill('#event-event_date', '2099-03-05')
  await Promise.all([page.waitForURL(/\/admin\/termine\/[\w-]+\?ok=created/), page.getByRole('button', { name: 'Termin anlegen', exact: true }).click()])
  await Promise.all([page.waitForURL(/ok=published/), page.getByRole('button', { name: 'Veröffentlichen', exact: true }).click()])

  // Seat someone by hand and open his row.
  await page.fill('#add-first_name', 'Karl')
  await page.fill('#add-email', 'karl@example.invalid')
  await page.fill('#add-phone', '0171 2345678')
  await Promise.all([page.waitForURL(/ok=seated/), page.getByRole('button', { name: 'Eintragen', exact: true }).click()])
  await page.click('summary:has-text("Karl")')
  await page.waitForSelector('a[href="tel:+491712345678"]')
  await axe(page, 'admin event')
  await shot('event-phone')

  for (const [path, name] of [
    ['/admin/termine', 'events'],
    ['/admin/teilnehmer', 'people'],
    ['/admin/stimmen', 'voices'],
  ]) {
    await page.goto(`${origin}${path}`)
    await axe(page, `admin ${name}`)
    await shot(`${name}-phone`)
  }

  await Promise.all([page.waitForURL(/ok=published-voice/), page.getByRole('button', { name: 'Freigeben', exact: true }).first().click()])
  await page.goto(`${origin}/admin/teilnehmer`)
  await page.click('a:has-text("Karl")')
  await axe(page, 'admin person')
  await shot('person-phone')
  await admin.close()

  const wide = await browser.newContext({ viewport: { width: 1280, height: 900 }, colorScheme: 'dark', reducedMotion: 'reduce' })
  const desk = await wide.newPage()

  watch(desk, 'admin desktop')
  await desk.goto(`${origin}/admin/login`)
  await desk.fill('#login-password', ADMIN_PASSWORD)
  await Promise.all([desk.waitForURL(`${origin}/admin`), desk.click('button[type="submit"]')])
  await axe(desk, 'admin overview dark')
  await desk.screenshot({ path: join(shots, 'admin-overview-desktop-dark.png'), fullPage: true })
  await desk.click('text=Teilnehmer und Nachrichten')
  await axe(desk, 'admin event dark')
  await desk.screenshot({ path: join(shots, 'admin-event-desktop-dark.png'), fullPage: true })
  await wide.close()
}

try {
  await mkdir(shots, { recursive: true })

  for (let attempt = 0; attempt < 100; attempt++) {
    if (
      await fetch(`${origin}/health`).then(
        (r) => r.ok,
        () => false,
      )
    )
      break

    await Bun.sleep(50)
  }

  // CHROMIUM_PATH: a Chromium already on the machine instead of Playwright's download.
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || undefined })

  try {
    await pages(browser)
    await interactions(browser)
  } finally {
    await browser.close()
  }

  assert.deepEqual(problems, [], `\n${problems.join('\n')}`)
  console.info(`Browser checks passed: ${PAGES.length} pages in light and dark, axe clean, interactions work.`)
} finally {
  server.kill()
  await server.exited
  await listmonk.stop(true)
  await sandbox.remove()
}

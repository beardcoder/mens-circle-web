# CLAUDE.md

Website for the Männerkreis. Astro 7, Tailwind CSS v4, SSR on the Bun runtime, EmDash as the
CMS (collections on SQLite, its admin with passkeys, one native plugin), the newsletter in
an external listmonk.
Code, comments and docs are English; user-facing content is German.
Commit messages are English too, in Conventional Commits form (`fix(seo): …`).

## Commands

```bash
bun run dev            # under an agent it daemonizes; bunx astro dev status|logs|stop
bun run build          # bun --bun astro build: Astro runs on Bun, like the server
bun run check          # astro check
bun run lint           # eslint; complexity ≤ 12, max-depth ≤ 4, blank lines, import order
bun run lint:fix       # sets blank lines and import order, then runs prettier
bun run format         # prettier
bun run format:check   # what CI runs; CLAUDE.md and README.md are formatted too
bun test               # each *.fixture.ts case runs in its own Bun process
bun run test:pages     # builds, then checks production HTML and headers (disposable EmDash site)
bun run test:browser   # builds, then Chromium: console/CSP errors, axe, forms (fake listmonk)
bun run brand:logo     # after editing src/lib/brand/logo.ts: logo files, favicons, mail marks
```

Verify with `check` + `lint` + `format:check` + `test`; CI (`.github/workflows/ci.yml`)
runs those, `build`, the production page checks and the browser check (Playwright +
axe, screenshots as an artifact). TypeScript stays on 6.x: `astro check` and typescript-eslint
refuse TS 7. Dependabot auto-merges minor and patch bumps once CI is green, except Astro and
its adapter (their own group, always reviewed by hand).

## Rules

**Runtime.** One Bun process runs `server.ts`: `Bun.serve()` around the handler of
`@igloczek/astro-bun-adapter` (standalone, autostart off; `dist/server/entry.mjs`): static
files (ETag/304, hashed `/assets/` immutable, the rest `public, max-age=0` added by
`server.ts`), SSR, actions and EmDash (admin and API under `/_emdash`). The adapter is
bundled and stays a dev dependency (as a dependency its `astro` peer bloats the image).
The build bundles everything. No compression in the app: the Coolify proxy and Cloudflare
do it. `404.astro` is prerendered; unmatched paths get it from disk and never reach the
middleware. `src/middleware.ts` checks the origin of every write outside `/_emdash` and
applies `lib/cache-policy.ts`.
Layers: `src/lib/server/*` is server-only (pages, actions, endpoints, the plugin);
`src/lib/shared/*` holds pure functions and types for everyone (no Node or Bun
imports; dates, HTML escaping, event views, DTOs, the entry → event mapping); components,
layouts and shared code never import the server lib (ESLint `no-restricted-imports`).
Pages load data and pass it as props. Deployed as one Docker image on Coolify (Bun pinned
to a minor, `oven/bun:1.4-slim`; the entrypoint hands `/data` to `bun` and runs the server
as `bun`; port 8090, SQLite on the `/data` volume; `/health` answers 503 when the CMS
database does not); env vars are in `.env.example` and the README. Retired URLs redirect in
`astro.config.mjs` (`redirects`, `/admin` → `/_emdash/admin`); `trailingSlash: 'never'`.

**CMS.** EmDash (`emdash`, an Astro integration in `astro.config.mjs`) owns the content
and the back office. Collections are defined in `seed/seed.json` (applied on first start;
`events` with drafts and revisions, `registrations`, `testimonials` with drafts); change
the model there and in the admin together. The database is `DATABASE_PATH`
(`./data/emdash.db`), baked into the build; admin sessions are Astro sessions in files
beside it. Pages read with `getEmDashCollection`/`getEmDashEntry`
(`lib/server/content.ts`), mapped to the site's event shape by `lib/shared/event-entry.ts`
(datetimes → Berlin day and `HH:MM`, Portable Text → plain text for meta, mails and
`.ics`). Use EmDash's own features (drafts, publish, trash, roles, the email pipeline)
before building around them. What collections cannot do lives in the one native plugin,
`src/plugin/index.ts`: public routes `register`, `testimonial`, `cancel`, the cron
tasks, and the admin's Block Kit views of who is signed up where (the page
"Anmeldungen", the widget "Nächster Abend", the panel under each event; route `admin`
and `event-registrations`, built in `lib/server/registration-admin.ts`); its logic is in `lib/server/registration.ts` and `registration-tasks.ts`, written
against `Store` (the slice of the plugin context it uses) so tests pass a fake. The
plugin API writes no reference links, so `registrations.event` is a reference field
without a relation (a text column holding the event id, filterable).

**Tests.** Nothing opens or reads on import: `loadConfig(env)` is pure. In-process tests
pass their own env to `loadConfig` or assign `config` fields. The plugin logic is tested
against a fake `Store` (`tests/registration.test.ts`). `test:pages` and `test:browser`
run the built server in a disposable EmDash site (`scripts/emdash-sandbox.ts`: the seed
plus test content through the `emdash seed` CLI, the server started in that directory).
EmDash reads a missing table as empty; to simulate a failed read, break the table
(`breakTable`).

**Actions.** The public forms are Astro Actions (`src/actions/forms.ts`, merged in
`index.ts`). They validate only in their Zod schemas, then call the plugin's public
routes through `lib/server/plugin-route.ts` (`locals.emdash.handlePublicPluginApiRoute`:
EmDash gives anonymous requests no other way to write). A refusal the plugin words for
the visitor (`NOT_FOUND`, `CONFLICT`) becomes the form's message; anything else is
"Es ist ein Fehler aufgetreten". `lib/form.ts` owns submit, field errors and the result
line of every public form (`FormStatus`); it loads the actions client on the first focus
in the form, not with the page. The registration (`components/event/EventRegister.astro`)
is a server-rendered form posting to `actions.register`: without JS the event page
answers the POST itself (`private, no-store`, never from or into the route cache; errors
keep the inputs). A full evening shows no form (no waiting list). Newsletter and
testimonial need JS. Feedback stays at the form rather than a toast. Public forms go
through `publicForm()` in `actions/forms.ts`: an in-process per-IP rate limit
(`lib/server/ratelimit.ts`, one more reason for a single replica; the IP comes from
`CF-Connecting-IP` with `TRUSTED_PROXY=cloudflare`, else the peer address, never from
`X-Forwarded-For`), a honeypot field (`website`) answered with a fake success, German
messages, and no internal error ever shown. Other endpoints: `/anmeldung/absagen` (the
signed cancel link from the participant mails, `lib/server/cancel-token.ts`; GET shows,
POST cancels through the plugin; private, noindex), `/health`, `/sitemap-events.xml`,
`/api/public/events/<slug>` (live seats), `/api/public/events/<slug>/ics` (served inline
from a URL: iOS cannot open a `data:` calendar link; fields in `lib/shared/ics.ts`),
`/fonts/mail/*` (CORS for listmonk),
`/event/<slug>/flyer.pdf` (the evening's A4 flyer, pdfkit in `lib/server/flyer.ts`, fonts
in `src/assets/pdf-fonts/`; `/flyer.pdf` redirects to the next evening's). pdfkit stays
external to the bundle (`vite.ssr.external`): it reads its own data files at runtime.

**Auth.** EmDash's own: passkeys, invites and roles under `/_emdash/admin`; the first admin
is created in its setup wizard. The site has no sign-in of its own. `CANCEL_LINK_SECRET`
(≥ 32 chars) signs the cancel links and has no fallback; never add a default.

**CSRF.** EmDash turns Astro's `checkOrigin` off for the whole site and guards only its own
routes. `src/middleware.ts` therefore refuses every write outside `/_emdash` whose
`Origin` is neither the public origin nor the requested host. Never remove that check.
`security.allowedDomains` (from `PUBLIC_SITE_URL`) lets Astro trust the proxy's
forwarded headers.

**CSP.** Astro's `security.csp` hashes every script it renders (a header on SSR
pages, a `<meta>` on prerendered ones); `server.ts` adds a second policy
(`frame-ancestors 'none'`, `object-src`, `base-uri`) plus `nosniff`, `Referrer-Policy` and
`Permissions-Policy`. EmDash sends its own complete policy for `/_emdash`. An
`is:inline` script must come from `src/scripts/inline.ts`, whose strings
`astro.config.mjs` hashes: a hash added from a component arrives after the SSR headers.
A new third-party host goes into the config's directives. Styles keep
`'unsafe-inline'` (the BayernAtlas component renders `<style>` into its shadow root).
JSON-LD escapes `<`. `test:pages` checks the hashes; HSTS is set at the proxy.

**Data.** A seat holds while its registration has no `cancelled_at`
(`holdsASeat()` in `lib/shared/event-entry.ts`); seats are counted from the
registrations of the event. A sign-up is created and then published, so the public pages
(which read published entries) count it. Full is full: no waiting list. The seat check
and the insert are two steps (`shortcut:` in `registration.ts`). Cancelling sets
`cancelled_at`; the admin can also trash a registration. More than one web replica on
the same SQLite file is not supported.

**Rendering.** Home, `/event` and the event pages are SSR with no content hydration:
dates, seats and approved testimonials are in the HTML. They sit in Astro's route cache
(`memoryCache` in `astro.config.mjs`: keyed by path, query ignored, at most 64 entries).
A page calls `Astro.cache.set(PUBLIC_CACHE)` (`lib/server/public-data.ts`: 5 min + 5 min
stale-while-revalidate, tagged with the collection names, which EmDash purges on every
publish, edit and trash in the admin) only after complete reads; the sign-up and the
cancel page await `purgePublicCache(context)`, so the lifetime only bounds what changes
with the clock. A failed read is a 503 with
`no-store`; a testimonial-only failure renders the page without storing it. An empty
schedule shows the "in Planung" card, never the error. No public page hydrates
an island; the registration shows the rendered seat snapshot. Public DTOs exclude precise addresses and participant data. The plugin counts the seats again on every sign-up; cached counts
do not reserve seats. Legal pages, personal page and testimonial form stay
prerendered.

**Caching.** `lib/cache-policy.ts` is the default for rendered responses (middleware):
`/_emdash`, `/anmeldung`, actions and server islands `private, no-store`; everything else
`public, max-age=0, must-revalidate` unless the route sets its own. The route cache wraps
the middleware: a hit is served with the headers stored on its miss. `server.ts` keeps
such a hit as bytes for one second per path (emptied by every non-GET request) and
answers it before the adapter. Static files keep
the adapter's headers. No `s-maxage`: the purge cannot reach Cloudflare. Public API
errors are `no-store`.

**Generated files.** `sitemap()` lists `/sitemap-events.xml` in the index (`customSitemaps`);
that route is ours (EmDash's per-collection sitemap lists only collections with its SEO
panel), and `src/pages/sitemap.xml.ts` sends EmDash's `/sitemap.xml` to the index.
`src/pages/llms.txt.ts` prerenders a short index of the three public content pages.
No live-site fetching, Markdown export or post-build patching is needed. Every
favicon, touch and app icon, the JSON-LD logo and the mail marks are generated and
committed from the drawing in `src/lib/brand/logo.ts` (`brand:logo`; tab sizes on
the 16px grid, larger ones snapped to whole pixels, each PNG rendered at its own size).
Never hand-edit them; `tests/brand-logo.test.ts` fails on drift. The
preview images `public/images/og-*.png` are plain committed files: the templates
that rendered them are gone (as are the print templates and the styleguide);
replace one by hand and bump its `?v=`.

**Images.** On prerendered pages, Astro's `<Image />` straight from `astro:assets`, no
wrapper component: `layout="constrained"` with `width`/`height` (Astro writes `srcset`
and `sizes`), `position` for the crop, Tailwind for the box (`image.responsiveStyles`
stays off). Photos live in `src/assets/images/`. SSR pages never use `<Image />`: it
would run sharp per request through `/_image`, which the middleware answers with 404 in
production. The home page uses pre-sized files beside the original with a written
`srcset`: Markus's photograph (`markus-kreis-{480,720,960}.avif`, square, AVIF q52);
regenerate them when the photo changes. Sharp is a build-time dev
dependency. All events use `/images/og-default.png`.

**Cron.** The plugin's cron, in process (EmDash's scheduler, UTC; scheduled on
`plugin:activate`): the reminder pass every 15 min, the retention at 02:30. No
`Bun.cron` (throws at boot) and no host-driven task. Reminders go out in Berlin
wall-clock time (`lib/server/reminder-window.ts`): 18:00–22:00 the evening before
("morgen"), else from 10:00 on the day until the start ("heute"), once per registration
(`reminder_sent_at`). Time: the admin stores `starts_at`/`ends_at` as instants; the site
works with a Berlin calendar day (`"2026-11-12"`) and `HH:MM` (`event-entry.ts`), and
every label, comparison, `.ics` and JSON-LD time comes from `lib/shared/time.ts`
(`formatDateLong`, `formatTimeRange` with one spelling, `zonedTime`, `isPast`,
`todayBerlin`). Never `getUTC*` on an event date. The retention anonymises the
registrations of events `RETENTION_DAYS` past (≤ `DEFAULT_RETENTION_DAYS`, the number
`/datenschutz` prints) and moves them to the trash; change the period in
`lib/shared/retention.ts` and the policy together. Logs never carry an address
(`logId()` in `listmonk.ts`). Beside `dist/`, the Docker image keeps `seed/`, the mail fonts
(`src/assets/mail`) and the production `dependencies`.

**Email.** Participant mails (confirmation with the calendar link, reminder) and the
admin's note of a registration go through EmDash's email pipeline (`ctx.email.send`;
SMTP from `EMAIL_SMTP_*` or Settings → Email; the console in `astro dev`). Their HTML is
in `lib/server/mail/` (one function per mail), the messages in `mail/index.ts`; a mail
that fails is logged and never fails the sign-up. Participant mails carry `cancelUrl`
(empty without `CANCEL_LINK_SECRET`; the templates then fall back to "write to us").
listmonk keeps only the newsletter (sign-up form, double opt-in, campaigns); its
campaign template is versioned in `listmonk-templates/` (edit there, paste into
listmonk). Mail colours come from `lib/shared/brand.ts`, which `tests/brand.test.ts`
holds equal to the `--p-*` primitives and to every hex in both template folders. The
brand name comes from `src/data/site.json` only. The templates show the word mark only
and load Big Shoulders Display and Public Sans from `/fonts/mail/`.

**Map.** The BayernAtlas web component (`<bayern-atlas>`, `atlas.bayern.de/wc.js`,
an iframe; keyless). Its script loads only near the viewport, as a classic script:
`type="module"` needs CORS, which atlas.bayern.de grants only to localhost and a few
origins, so it worked locally and failed live; it reads its attributes
once, on connect, and takes commands (`addMarker`) only after `baLoad`. `c` is lon,lat.
Keep the attribution line under the map.

**Styling.** Tailwind v4 (`@tailwindcss/vite`), CSS-first. `styles/theme.css` holds the
tokens, variants, surfaces and keyframes; `global.css` (public, one shared hashed file)
is the entry. It reads classes from `src/` only (`source('..')`, so words in mail
templates and tests never become utilities) and skips server-only code and the plugin
with `@source not`; EmDash's admin brings its own styles. Printing a page of the site (`@media print`) lives in `global.css`.
Reading text stays sharp as the page scrolls. Everything tied to the scroll (the
ember line, the horizon's drift, the reveal, the event dock) uses CSS scroll and view
timelines (`animation-timeline`); the FAQ is native `<details>`; no animation
script ships to the browser. The opening, page transitions, loops and
state transitions are the theme's own keyframes and `--animate-*` tokens (`rise`,
`skeleton`).
No `<style>` blocks and no component stylesheets: utilities in the
markup, recipes in `lib/ui.ts`, components in `components/ui/`. Class strings are complete and static; never add a class that sets a
property the component already sets (add a prop). Scripts hook onto `data-*`
attributes, never onto styling classes; states are `data-*` too (`data-open`,
`data-state`, `data-tone`).

## Design

- The idea: fire and rock. Men sit in a circle by a fire on a wide evening plain,
  the place at the front free for the visitor. Stone and basalt as the grounds,
  moss for the land, one ember accent; tall, heavy, condensed titles on wide, open
  bands; thick rules instead of boxes; straight edges, cut corners and diagonal
  section edges; breath as a visible motif (four seconds in, six out).
- Voice: lower the threshold first (what a man does not have to do), then the
  offer. "du", plain German, short sentences, the host in the first person; Kreis,
  Abend, zuhören, reden, atmen, Grundregeln, Platz; never Reise, Transformation,
  Energie, Heilung, Raum halten, Safe Space, Community; no promises, never therapy;
  testimonials verbatim; no dashes for effect, slogan contrasts, triads or therapy
  phrases; each point once per page.
- Colours are roles (`ground`, `ground-alt`, `surface`, `fg`, `fg-soft`, `fg-muted`,
  `link`, `line`, `line-strong`, `line-bold`, `moss`, `accent`, `accent-strong`,
  `on-accent`, `danger`, `overlay`, `paper`), mixed in `theme.css` from five
  primitives on `:root` only (`--p-paper #efece6`, `--p-ink #1a1d1c`,
  `--p-char #0b0d0c`, `--p-moss #3b4a3a`, `--p-accent #e2491b`), mirrored in
  `lib/shared/brand.ts` (`tests/brand.test.ts`), never in markup. The fire circle
  alone keeps its land palette (`fire-scene.ts`, `FireCircle.astro`). The ember is
  large or drawn (≥ 3:1), never small text: small links are `link`; the label on the
  ember is `on-accent` (char). Every text pair ≥ 4.5:1 on every ground in both modes,
  control lines and the ember ≥ 3:1 (`tests/contrast.test.ts`). Day and night
  follow the system (`light-dark()`); `ModeToggle` pins Auto · Hell · Dunkel.
  Grounds are flat: no gradient, glow, texture or shadow.
- Grounds: `Section ground` is `default` (stone), `alt` (the stone band) or `dark`
  (`surface-dark`, basalt in both modes). `Section cut="up" | "down"` gives the
  diagonal top edge; alternate grounds along the page, and give a band that follows
  one on the same ground a different ground or a cut, never just more space.
- Layout: content 1280px wide between the gutters (`Container`, `max-w-page`; the
  header and footer share its edges); what breaks out to the window uses `--edge`
  (or `100cqw` inside a container query, as the registration panel does). From `lg`
  a twelve-column grid (`margin` in `lib/ui.ts`: a margin on 1–3 beside the content
  on 4–12); below `lg` everything stacks. Breakpoints: `sm` 36rem, `md` 48rem
  (tablet), `lg` 64rem (desktop), `nav` 68.75rem (header links), `xl` 80rem. Splits
  that would squeeze a title or its text into a narrow column on a tablet (the
  pacer beside the home statement, the next-evening slab, the ground rules' rows,
  the host's terms, Markus, the breath quote) start at `lg`, not `md`.
- Space comes from the tokens, per width: `section` 56 / 96 / 128px, `band`
  48 / 64 / 80px, `group` 40 / 48 / 64px, `grid` 32 / 48px, `gutter`
  20 / 40 / 64 / 80px (`theme.css`, `:root`). A section's diagonal cut eats into
  the space of the one before it: give the last element above a cut room enough to
  clear it. A list under a page intro's rule starts `pt-group` below it, never on it.
- Type: Big Shoulders Display (`font-display`, 800; the home statement 900 in upper
  case) and Public Sans (`font-sans`), both variable in `src/assets/fonts/`, local
  provider, preloaded, `font-display: optional` (never `swap` or `block`). Roles
  `text-hero`, `text-poster`, `text-page`, `text-section`, `text-sub`,
  `text-index`, `text-quote`, `text-xl`, `text-lg` (a lead), `text-md` (body),
  `text-base` (controls), `text-sm`, `text-xs`. Upper case only in the home
  statement; no tracked small caps. A date sets the weekday on one line and the
  date whole on the next (`view.title`), so no line starts with the month or the
  year; words that must not part (`2–4`, `E-Mail` in a title) are bound with word
  joiners (`\u2060`).
- Shapes: no radius anywhere. Buttons `cut` (0.7rem corner), photographs and the
  next-evening slab `cut-lg`; outline buttons draw their cut edge. Fields square,
  2px `line-bold`, 3px `danger` when refused. No card or box around content: rows
  between thick rules. No shadow.
- Motifs, each one component: `FireCircle` (six men evenly round the fire, the
  place at the front free; with people and sparks in the home opening and a page's
  closing invitation `Cta`, without people above the home page's dates by mail),
  `BreathPacer`, the strike (`data-strike`; in "Das musst du nicht" only the titles
  step in, the reasons keep one column), `SeatBar` (every chair a slot), `Lockup`
  (the word mark alone: Big Shoulders 800, on two lines on phones, its first word
  only below 24rem, below 30rem beside an event's longer action). The icon (favicon,
  touch and app icons, the JSON-LD logo) is the pacer's hexagon as an ember ring
  with a solid centre, drawn in `src/lib/brand/logo.ts`, never shown on the page.
  Not used: mandalas, lotus, chakras, pastel palettes, mountains as the main motif,
  stock photos.
- Shared components: `EventSummary` (every date: date, facts, `SeatBar`, action;
  fed by `lib/shared/event-status.ts`), `SeatBar` (`lib/shared/seats.ts`), `PageIntro`,
  `Fact`, `Button`, `Field` + `FormStatus`, `Accordion`, `LinkList`, `Prose`. Use
  them; do not restyle a copy.
- Home: the opening (statement, pacer, lead, two actions, the fire circle; on
  phones and tablets the pacer sits under the actions and the fire's sky runs up
  under it), the next evening as a basalt slab over the fire's foot (`#termine`),
  four facts, "Das musst du nicht" (`#musst-du-nicht`), "So läuft ein Abend"
  (`#abend`), the breath (`#atmen`, dark), the ground rules (`#grundregeln`, CHAOS and
  the host's terms), Markus (`#markus`), voices (`#stimmen`), questions (`#fragen`),
  the dates by mail (`#benachrichtigung`), the footer.
- Sub-pages open with `PageIntro` on the stone above a thick rule (a `Prose` column's
  first subheading draws no second rule under it); an event page opens with
  `EventIntro`: date, hours (their own line on phones), place, title, beside it from
  `lg` the registration as a dark panel out to the window's edge; once the title
  passes under the bar the `EventDock` takes over the date. `/event`: the dates, the
  questions on the stone band with a cut, the links on the stone.
- Header 72px on the stone with a thick rule: the word mark, from `nav` the links
  from `navigation.json`, the one action. The phone menu is a native modal
  `<dialog>` on the dark ground, opening as a circle from its button; its word mark
  is the bar's, line for line. The footer is dark; a line at its top parts it from a
  last band on the same ground; every contact link has its icon.
- Motion: physical and slow. The opening arrives once on load (`data-opening`,
  `data-enter`, slower on phones); the fire's sparks, smoke and flames and the
  breath loop; scroll and view timelines drive the ember line, the horizon's drift
  and the one-time reveal of titles and numerals (`data-reveal`: over the lowest
  quarter of the window, a third on phones with a shorter slide, measured in the
  window, never in the element, so a flick never skips it); buttons move 2px up the
  diagonal; the page change wipes in behind a slanted edge; after a registration the
  next slot of the seat bar fills. Transforms and opacity only, CSS first, no
  animation script. Never: pinning or scroll-jacking, anything that follows the
  pointer, anything that starts invisible on the first screen. Under reduced motion
  everything rests.
- Motion holds CLS 0 and causes no forced reflow. Never read layout or `scrollY` at
  load. No `content-visibility`. No `:has()` on `body` or `html`.
- Styles live in the component's markup as utilities. `global.css` is one stylesheet
  for every public page, so keep one-off arbitrary values few.

## Conventions

- Content and section order live directly in `src/pages/*.astro`; legal pages are
  explicit `impressum.astro` and `datenschutz.astro` routes. No content collections
  or JSON page content. Section components live in `src/components/blocks/`; pages
  pass their content explicitly as props and rich-text slots. Load dynamic data in
  server code or through the public JSON endpoints; blocks only render their inputs. Component-specific
  browser behavior belongs in its own `<script>` (Header, ModeToggle,
  BackToTop, ActionBar, EventDock), with no global client entry. Public form helpers stay
  in `lib/form.ts`. `Prose` accepts inline markup in its slot or
  an `html` prop for dynamic content. Static FAQ answers, journey steps and facts
  use slotted item components at their page location, rather than frontmatter arrays.
  FAQ and journey microdata describe the visible HTML directly, including dynamic
  event answers. `src/data/*.json` is shared site config.
- The brand name comes from `site.siteName`; never type it out.
- Canonical URLs come from `lib/canonical.ts`.
- Prefetch is one Speculation Rules block in `Layout.astro`: same-origin links on hover
  or press (Chromium), never `/admin`, `/_emdash` or `/api`. No Astro prefetch script and
  no per-link attributes.
- Search: every public page is indexed and in the sitemap, the legal pages and
  `/teile-deine-erfahrung` included; only `/_emdash` (EmDash's admin and API), the
  cancel page and the 404 stay out (`noindex` on the cancel page and the 404). llms.txt lists the
  three content pages. An event held outside Straubing names its
  place in the `<title>` (≤ 60 chars, brand dropped first). Structured data states only
  what the pages say (Person, `areaServed`); no FAQPage for rich results.
- JSON-LD ids (`#organization`, `#markus`, `#website`, `#series`) are defined once.
- Aliases: `@lib/*`, `@components/*`, `@data/*`.
- Layout ESLint enforces (`eslint.config.ts`; Prettier leaves it alone): a blank line
  after declarations (one-line ones may stand together), around `if`, loops,
  `switch` and `try`, and before `return`. Imports are sorted in groups: side
  effects, `node:`/`bun:`, `astro:` and packages, aliases, relative.

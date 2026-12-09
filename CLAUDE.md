# CLAUDE.md

Website for the Männerkreis. Astro 7, Tailwind CSS v4, SSR on the Bun runtime, its own
back office under `/admin` (server-rendered Astro pages and Astro Actions on SQLite through
drizzle-orm, no UI framework),
the newsletter in an external listmonk.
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
bun run test:pages     # builds, then checks production HTML, headers and the back office (disposable database)
bun run test:browser   # builds, then Chromium: console/CSP errors, axe, forms (fake listmonk)
bun run brand:logo     # after editing src/lib/brand/logo.ts: logo files, favicons, mail marks
bun run db:generate    # after editing src/server/db/schema.ts: the next migration in drizzle/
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
`server.ts`), SSR, actions and the back office (`/admin`). The adapter is
bundled and stays a dev dependency (as a dependency its `astro` peer bloats the image).
The build bundles everything. No compression in the app: the Coolify proxy and Cloudflare
do it. `404.astro` is prerendered; unmatched paths get it from disk and never reach the
middleware. `src/middleware.ts` checks the origin of every write, lets nobody into `/admin`
without a session, starts the scheduler and applies `lib/cache-policy.ts`.
Layers (aliases `@server`, `@features`, `@lib`, `@components`, `@layouts`, `@data`):

- `src/pages/` (and `src/actions/`, the routes of the writes) handle the request: read
  params and forms, call a feature function, render, answer or redirect. No query, no
  transaction, no business rule.
- `src/features/<type>/` owns the rules and the data of one type: `events`,
  `registrations`, `participants`, `testimonials`, `messages`, `newsletter`. Pure files
  at its top (`validation.ts` with the Zod form rules, the record types, views such as
  `events/status.ts`) may be imported by anyone; `server/` holds `queries.ts` (the
  reads, shared by public and admin routes) and one file per use case
  (`publish-event.ts`, `sign-up.ts`, `cancel-registration.ts` …) with drizzle written
  directly in the function. Functions are named for what they do (`findEvent`,
  `listSeatedRegistrations`, `registerForEvent`, `setEventPublished`).
- `src/server/` is the shared infrastructure: `db/client.ts` + `db/schema.ts`,
  `auth/` (`session.ts`: password, cookie, sessions; `access.ts`: who may reach the back
  office), `config`, `mailer` + `mail/`, `ratelimit`, `refusal`, `scheduler`,
  `public-cache`, `admin-notes`.
- `src/components/` (`site/`, `admin/`, `shared/` for what both use) and `src/layouts/`
  (`SiteLayout`, `AdminLayout`) only render their props. `src/lib/` is pure code for
  everyone (time, format, text, HTML escaping, field rules, class recipes, brand).
- ESLint (`no-restricted-imports`) keeps components, layouts, `lib` and the pure feature
  files away from `@server/*`, `features/*/server`, drizzle and Node/Bun modules, so no
  server code reaches a client bundle. Pages load data and pass it as props.

Deployed as one Docker image on Coolify (Bun pinned
to a minor, `oven/bun:1.4-slim`; the entrypoint hands `/data` to `bun` and runs the server
as `bun`; port 8090, SQLite on the `/data` volume; `/health` answers 503 when the database does not); env vars are in `.env.example` and the README. Retired URLs redirect in
`astro.config.mjs` (`redirects`); `trailingSlash: 'never'`.

**Data layer.** One SQLite file (`DATABASE_PATH`, `./data/mens-circle.db`, read at start,
never baked into the build), opened with `bun:sqlite` and drizzle-orm on first use
(`server/db/client.ts`; WAL, foreign keys on). The tables are code in `server/db/schema.ts`
(keys are the column names, so rows read as the records in `features/*`). A schema change
is a migration: edit `schema.ts`, run `bun run db:generate`, commit what it writes into
`drizzle/` (never edit an applied migration). Opening the database applies them
(`migrate`, read from `./drizzle` in the working directory; the image copies it). A file
written before drizzle is adopted: `client.ts` adds the columns the first back office lacked,
and the baseline (`drizzle/0000_baseline.sql`, every statement `IF NOT EXISTS`) creates
only what is missing. Tables: `events`, `participants` (one row per address),
`registrations` (one row per person and evening, `status` `registered` or `cancelled`;
`waitlist` and `attended` only in old rows), `testimonials`, `event_messages`,
`admin_sessions`, `meta`. Every query lives in a feature's `server/` (reads in
`queries.ts`, writes in the use case that needs them; synchronous); the sessions in
`server/auth/session.ts`, `meta` in `server/scheduler.ts`. A query more than one
caller needs is shared from its `queries.ts` (`seatHeld` and `byName` from
`registrations/server/queries.ts`); there is no repository layer in between.
`features/events/event.ts` maps a row
plus its seat count to the site's event shape (`EventRecord`); an event's description
is plain text, rendered by `lib/text.ts` (blank lines part paragraphs, "- " lines
a list). An event's slug is set once on creation (`title-day`) and never changes.

**Back office.** `/admin`, German, built from the site's own tokens, recipes and
components (`layouts/AdminLayout.astro`, `components/admin/`, `Field`, `SeatBar`,
`EventSummary`): Übersicht, Termine, Teilnehmer, Stimmen. No client framework and no
script: every page under `src/pages/admin/` is server-rendered, and every write is a
host action (see Actions: `actions.event.publish`, `actions.registration.add` …), posted
by a plain `<form method="post" action={actions.<type>.<name>}>` with a hidden `id`. The
middleware runs every form action posted from a page under `/admin`: a write that goes
through redirects to the page it names with `?ok=<code>` (the notes in
`server/admin-notes.ts`); a refusal renders the posting page again with
its message (`locals.actionError`, shown by `noteOf`) and its field errors
(`Astro.getActionResult` + `isInputError`, the typed values from the request).
Destructive actions sit behind a native `<details>`. Phones first: a bar of the four
sections at the thumb, native date and time pickers, call / WhatsApp / mail links per
person. A new evening is prefilled from the latest one (`suggestEvent`), or copied from
any (`?von=<id>`), and starts as a draft. Keep it this small: a feature is a form, an
action in the file of its type and a function in that type's `features/<type>/server/`.

**Tests.** Nothing opens or reads on import: `loadConfig(env)` is pure and the database
opens on first use. In-process tests pass their own env to `loadConfig` or assign
`config` fields, hand in an in-memory database (`useDatabase(openDatabase(':memory:'))`)
and a collecting mail transport (`useMailTransport`); `tests/registration.test.ts` runs
the whole logic that way. `test:pages` and `test:browser` run the built server on a
disposable database (`scripts/sandbox.ts`: rows written through drizzle into a
temporary file, `DATABASE_PATH` of the server started there); both sign in to the back
office and work through its actions. The form rules (`features/*/validation.ts`) are tested as
Zod schemas, the host's writes through the feature functions the actions call. To simulate a failed read, break
the table (`breakTable` renames it: SQLite reads an unknown double-quoted column as a
string literal, so a renamed column fails nothing). `tests/db.test.ts` adopts a file of
the first back office.

**Actions.** Every write is an Astro Action, one file per type in `src/actions/`, named
`actions.<type>.<name>` and merged in `index.ts` (whose table lists them all). An action
is the route of a write and calls the functions of its feature (`features/<type>/server/`):

| file               | visitor                | host                                       | feature                  |
| ------------------ | ---------------------- | ------------------------------------------ | ------------------------ |
| `events.ts`        |                        | create, update, publish, unpublish, remove | `events`                 |
| `registrations.ts` | register, cancelByLink | add, cancel, restore, note, resend, remove | `registrations`          |
| `participants.ts`  |                        | update, remove                             | `participants`           |
| `testimonials.ts`  | submit                 | create, update, publish, unpublish, remove | `testimonials`           |
| `messages.ts`      |                        | send                                       | `messages`               |
| `newsletter.ts`    | subscribe              |                                            | `newsletter` (listmonk)  |
| `session.ts`       |                        | signIn, signOut                            | `server/auth/session.ts` |

An action validates only in its Zod schema (`features/<type>/validation.ts`, pure, so the
tests parse them; shared field rules in `lib/fields.ts`), then calls its feature's
function, which also sends the mails (`registrations/server/sign-up.ts`,
`messages/server/send-event-message.ts`).
`actions/guards.ts` says who may call what. `host()` (through `requireHost()` in
`server/auth/access.ts`): only as a form from a page under
`/admin` (anywhere else, `/_actions` included, it answers 404), only with a session;
answers `{ to, ok }` and empties the public route cache. `visitor()`: the public forms,
with an in-process per-IP rate limit (`server/ratelimit.ts`, one more reason for a
single replica; the IP comes from `CF-Connecting-IP` with `TRUSTED_PROXY=cloudflare`, else
the peer address, never from `X-Forwarded-For`), a honeypot field (`website`) answered
with a fake success, German messages, and no internal error ever shown: a `Refusal`
(`server/refusal.ts`, worded for the visitor: full, twice, past) becomes the form's
message, anything else "Das Formular konnte nicht verarbeitet werden". `lib/form.ts` owns
submit, field errors and the result line of every public form (`FormStatus`; `ACTIONS`
maps each `data-form` to its action); it loads the actions client on the first focus in
the form, not with the page. The registration (`components/site/event/EventRegister.astro`) is
a server-rendered form posting to `actions.registration.register`: without JS the event
page answers the POST itself (`private, no-store`, never from or into the route cache;
errors keep the inputs). A full evening shows no form (no waiting list). Newsletter and
testimonial need JS. Feedback stays at the form rather than a toast. Other endpoints: `/anmeldung/absagen` (the
signed cancel link from the participant mails, `registrations/server/cancel-link.ts`; GET shows,
its button posts to `actions.registration.cancelByLink`, rate-limited; private, noindex), `/health`, `/sitemap-events.xml`,
`/api/public/events/<slug>` (live seats), `/api/public/events/<slug>/ics` (served inline
from a URL: iOS cannot open a `data:` calendar link; fields in `features/events/ics.ts`),
`/fonts/mail/*` (CORS for listmonk),
`/event/<slug>/flyer.pdf` (the evening's A4 flyer, pdfkit in `features/events/server/flyer.ts`, fonts
in `src/assets/pdf-fonts/`; `/flyer.pdf` redirects to the next evening's). pdfkit stays
external to the bundle (`vite.ssr.external`): it reads its own data files at runtime.

**Auth.** The back office has one password, `ADMIN_PASSWORD` (≥ 12 characters, plain or
a `Bun.password` hash; no fallback, never add a default), checked in
`server/auth/session.ts` (rate-limited per IP on the sign-in page). A session is a random
token in an `HttpOnly`, `SameSite=Lax` cookie scoped to `/admin`, valid 30 days; the
database keeps only its hash. The middleware redirects every `/admin` request without
one to `/admin/login` (401 for writes). `CANCEL_LINK_SECRET` (≥ 32 chars) signs the
cancel links and has no fallback either.

**CSRF.** Astro's `checkOrigin` is on, but lets a request without an `Origin` pass.
`src/middleware.ts` therefore refuses every write whose `Origin` is neither the public
origin nor the requested host, the back office's forms included. Never remove that
check. `security.allowedDomains` (from `PUBLIC_SITE_URL`) lets Astro trust the proxy's
forwarded headers.

**CSP.** Astro's `security.csp` hashes every script it renders (a header on SSR
pages, a `<meta>` on prerendered ones); `server.ts` adds a second policy
(`frame-ancestors 'none'`, `object-src`, `base-uri`) plus `nosniff`, `Referrer-Policy` and
`Permissions-Policy`. The back office renders under the same policy. An
`is:inline` script must come from `src/scripts/inline.ts`, whose strings
`astro.config.mjs` hashes: a hash added from a component arrives after the SSR headers.
A new third-party host goes into the config's directives. Styles keep
`'unsafe-inline'` (the BayernAtlas component renders `<style>` into its shadow root).
JSON-LD escapes `<`. `test:pages` checks the hashes; HSTS is set at the proxy.

**Data.** A seat holds while its registration's status is `registered`
(`holdsASeat()` in `features/registrations/registration.ts`); seats are counted from the registrations
of the event in the query that reads it. `takeSeat` (`registrations/server/sign-up.ts`) counts and inserts in
one transaction; a cancelled registration of the same person is taken up again. Full is
full for the public: no waiting list; the host may seat someone beyond the limit.
Cancelling sets `cancelled_at` and the status; the host can also delete a registration,
a person or an event for good (cascades; a person on no list is removed). More than one
web replica on the same SQLite file is not supported.

**Rendering.** Home, `/event` and the event pages are SSR with no content hydration:
dates, seats and approved testimonials are in the HTML. They sit in Astro's route cache
(`memoryCache` in `astro.config.mjs`: keyed by path, query ignored, at most 64 entries).
A page calls `Astro.cache.set(PUBLIC_CACHE)` (`server/public-cache.ts`: 5 min + 5 min
stale-while-revalidate, tagged) only after complete reads; the sign-up, the cancel page
and every write in the back office await `purgePublicCache(context)`, so the lifetime only bounds what changes
with the clock. A failed read is a 503 with
`no-store`; a testimonial-only failure renders the page without storing it. An empty
schedule shows the "in Planung" card, never the error. No public page hydrates
an island; the registration shows the rendered seat snapshot. Public DTOs exclude precise addresses and participant data. Every sign-up counts the seats again; cached counts
do not reserve seats. Legal pages, personal page and testimonial form stay
prerendered.

**Caching.** `lib/cache-policy.ts` is the default for rendered responses (middleware):
`/admin`, `/anmeldung`, actions and server islands `private, no-store`; everything else
`public, max-age=0, must-revalidate` unless the route sets its own. The route cache wraps
the middleware: a hit is served with the headers stored on its miss. `server.ts` keeps
such a hit as bytes for one second per path (emptied by every non-GET request) and
answers it before the adapter. Static files keep
the adapter's headers. No `s-maxage`: the purge cannot reach Cloudflare. Public API
errors are `no-store`.

**Generated files.** `sitemap()` lists `/sitemap-events.xml` in the index (`customSitemaps`);
that route lists the published events from the database, and `src/pages/sitemap.xml.ts`
sends `/sitemap.xml` to the index.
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

**Cron.** In process (`server/scheduler.ts`, plain timers started by the middleware
on the first rendered request; the health probe sees to that): the reminder pass every
15 min, the retention once a Berlin day from 03:00 (`meta.retention_day`). No
`Bun.cron` (throws at boot) and no host-driven task. The passes are in
`registrations/server/reminders.ts` and `delete-old-registrations.ts`. Reminders go out in Berlin
wall-clock time (`features/registrations/reminder-window.ts`): 18:00–22:00 the evening before
("morgen"), else from 10:00 on the day until the start ("heute"), once per registration
(`reminder_sent_at`). Time: an event is stored as
a Berlin calendar day (`"2026-11-12"`) and `HH:MM`, and
every label, comparison, `.ics` and JSON-LD time comes from `lib/time.ts`
(`formatDateLong`, `formatTimeRange` with one spelling, `zonedTime`, `isPast`,
`todayBerlin`). Never `getUTC*` on an event date. The retention deletes the registrations of events `RETENTION_DAYS` past (≤ `DEFAULT_RETENTION_DAYS`, the number
`/datenschutz` prints), and with them every person on no other list; change the period in
`features/registrations/retention.ts` and the policy together. Logs never carry an address
(`logId()` in `newsletter/server/subscribe.ts`). Beside `dist/`, the Docker image keeps the mail fonts
(`src/assets/mail`), the migrations (`drizzle/`) and the production `dependencies`
(pdfkit and nodemailer stay external to the bundle; drizzle-orm is bundled, a dev
dependency like the adapter).

**Email.** Participant mails (confirmation with the calendar link, reminder, the host's
message to everyone on an evening's list, logged in `event_messages`) and the host's
note of a registration go out over SMTP (`server/mailer.ts`: nodemailer,
`EMAIL_SMTP_*`; without a host nothing is sent and the back office says so). Their HTML is
in `server/mail/` (one function per mail), the messages in `mail/index.ts`; a mail
that fails is logged and never fails the sign-up. Participant mails carry `cancelUrl`
(empty without `CANCEL_LINK_SECRET`; the templates then fall back to "write to us").
listmonk keeps only the newsletter (sign-up form, double opt-in, campaigns); its
campaign template is versioned in `listmonk-templates/` (edit there, paste into
listmonk). Mail colours come from `lib/brand/palette.ts`, which `tests/brand.test.ts`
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
templates and tests never become utilities) and skips server-only code
with `@source not`; the back office uses the same stylesheet. Printing a page of the site (`@media print`) lives in `global.css`.
Reading text stays sharp as the page scrolls. Everything tied to the scroll (the
ember line, the horizon's drift, the reveal, the event dock) uses CSS scroll and view
timelines (`animation-timeline`); the FAQ is native `<details>`; no animation
script ships to the browser. The opening, page transitions, loops and
state transitions are the theme's own keyframes and `--animate-*` tokens (`rise`,
`skeleton`).
No `<style>` blocks and no component stylesheets: utilities in the
markup, recipes in `lib/ui.ts`, components in `components/site/ui/` and `components/shared/`. Class strings are complete and static; never add a class that sets a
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
  `lib/brand/palette.ts` (`tests/brand.test.ts`), never in markup. The fire circle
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
  fed by `features/events/status.ts`), `SeatBar` (`features/events/seats.ts`), `PageIntro`,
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
  or JSON page content. Section components live in `src/components/site/blocks/`; pages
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
- Prefetch is one Speculation Rules block in `SiteLayout.astro`: same-origin links on hover
  or press (Chromium), never `/admin` or `/api`. No Astro prefetch script and
  no per-link attributes.
- Search: every public page is indexed and in the sitemap, the legal pages and
  `/teile-deine-erfahrung` included; only the back office (`/admin`), the cancel page and the 404 stay out (`noindex` on the cancel page and the 404). llms.txt lists the
  three content pages. An event held outside Straubing names its
  place in the `<title>` (≤ 60 chars, brand dropped first). Structured data states only
  what the pages say (Person, `areaServed`); no FAQPage for rich results.
- JSON-LD ids (`#organization`, `#markus`, `#website`, `#series`) are defined once.
- Aliases: `@lib/*`, `@components/*`, `@data/*`.
- Layout ESLint enforces (`eslint.config.ts`; Prettier leaves it alone): a blank line
  after declarations (one-line ones may stand together), around `if`, loops,
  `switch` and `try`, and before `return`. Imports are sorted in groups: side
  effects, `node:`/`bun:`, `astro:` and packages, aliases, relative.

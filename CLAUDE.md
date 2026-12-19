# CLAUDE.md

Website and back office for the Männerkreis. Bun only: `Bun.serve` with a small kernel of
its own (`src/http`), views in JSX rendered to HTML strings on the server
(`@kitajs/html`), Tailwind CSS v4, SQLite through drizzle-orm, every write a form action,
newsletter and mail delivery in an external listmonk. Code, comments and docs are
English; user-facing content is German. Commits follow Conventional Commits (`fix(seo): …`).

## Commands

```bash
bun run dev            # assets (readable, rebuilt on change) + server on :4321 with --watch
bun run build          # dist/assets: hashed CSS, client JS, fonts, images, manifest.json
bun run check          # tsc --noEmit
bun run lint           # eslint (complexity ≤ 12, max-depth ≤ 4, blank lines, import order)
bun run lint:fix       # eslint --fix, then prettier
bun run format:check   # what CI runs
bun test               # in-process tests
bun run test:pages     # build + production HTML, headers, back office (disposable database)
bun run test:browser   # build + Chromium: console/CSP errors, axe, forms
bun run brand:logo     # after editing src/lib/brand/logo.ts
bun run db:generate    # after editing src/server/db/schema.ts
```

Verify with `check` + `lint` + `format:check` + `test`; CI also runs the build,
`test:pages` and `test:browser`. TypeScript stays on 6.x (typescript-eslint refuses 7).
Dependabot auto-merges minor/patch bumps.

## Structure

```
server.ts               Bun.serve() around the app (src/app.ts), scheduler start, graceful shutdown
src/app.ts              the route table, retired URLs, the site (assets, CSP, analytics)
src/http/               the kernel: app (preflight, admin door, page/endpoint dispatch, form posts),
                        route (page(), endpoint()), cache (public route cache), security (CSP,
                        headers, origin check), static (public/ + dist/assets), forms, cookies
src/routes/             one module per URL: view(ctx) reads (drizzle) and renders, plus the actions
                        its forms may post; or an endpoint
src/actions/            every write: one file per type with its Zod schema and the drizzle writes,
                        merged in index.ts; guards.ts: host() / visitor()
src/server/             db (client, schema, queries: the reads several routes share), auth, back-office
                        (?ok notes, form state), cancel-link, config, flyer, mailer + mail/, ratelimit,
                        refusal, scheduler (reminders, retention)
src/components/         site/, admin/, shared/: JSX components, render props only; `*.client.ts` beside
                        a component is its browser code, bundled by src/client/site.ts
src/layouts/            SiteLayout, AdminLayout
src/lib/                pure code for everyone (event, registration, seats, ics, event-seo, time, format,
                        text, html, fields, ui recipes + cx, brand) and the page context (page.ts)
src/icons/              SVG files, imported as text, wrapped as components in icons/index.ts
scripts/build.ts        the asset build (Tailwind + Lightning CSS, Bun.build, hashed copies)
```

Types of record: events, registrations, participants, testimonials, messages, newsletter.
A read lives in the page that shows it; only reads several pages, actions or the scheduler
share go into `server/db/queries.ts`. A write lives in its action. Name functions for what
they do (`findEvent`, `readSchedule`, `takeSeat`). ESLint (`no-restricted-imports`) keeps
components, layouts, `lib` and client code away from `@server/*`, `src/http`,
`src/actions`, drizzle and Node/Bun modules (type imports pass): pages read and pass
props. Aliases: `@server`, `@lib`, `@components`, `@layouts`, `@data`.

## Rules

**Runtime.** One Bun process (`server.ts`); no framework, no bundled server. No
compression in the app (Coolify proxy and Cloudflare do it). Docker image
`oven/bun:1.5-slim`, port 8090, SQLite on `/data`, runs as `bun`; it keeps `server.ts`,
`src/`, `public/`, `dist/assets`, `drizzle/` and the production deps, and runs the
sources as they are. `/health` answers 503 when the database does not. Retired URLs
redirect in `src/app.ts` (301); a trailing slash redirects to the path without one.
More than one replica is not supported (in-process rate limit, scheduler, SQLite,
route cache).

**Views.** JSX compiles against `@kitajs/html` (`jsxImportSource`) to a string, or a
promise of one when a child awaits. Children are not escaped (the content is curated,
markup and JSON-LD go straight in); attribute values are. Text a visitor typed that is
shown as element content (participant names, addresses, notes, voices, a refused
form's textarea) carries Kita's `safe` attribute. `currentPage()` (`lib/page.ts`,
AsyncLocalStorage) gives the URL being rendered, also after an `await`. `true` renders
an attribute bare and `false` drops it, so an `aria-*` that must read "false" is the
string. JSX drops the line break between text and an element: write `{' '}` where a
space must stay. Classes with `cx()` (`lib/ui.ts`).

**Routes.** A page module is `page({ view, actions, sitemap })`: `view(ctx)` reads what
the page shows (params, query, cookies, the database) and returns its JSX, or a
`Response` (redirect, 404); a failed read sets `ctx.status = 503` and `no-store`.
`actions` lists the writes a form on this page may post. Only listed actions run, and only on a POST to the
page (`?_action=<type>.<name>`, `lib/form-action.ts`); the answer is a 303 redirect or
the page rendered again with `form` (`Posted`: what was typed, the refusal or the
message), or JSON when the form was sent by script (`Accept: application/json`). An
endpoint (`endpoint({ GET })`) answers files, JSON or XML itself.

**Data.** `DATABASE_PATH` (default `./data/mens-circle.db`), opened on first use with
WAL and foreign keys; opening applies `drizzle/`. A schema change is: edit `schema.ts`,
`bun run db:generate`, commit the migration; never edit an applied one. Registration
`status` is `registered` or `cancelled`; a seat holds while `registered` (`seatHeld` in
`schema.ts`). `takeSeat` counts and inserts in one transaction; the public never gets
past full (no waiting list), the host may overbook. An event is a Berlin calendar day
plus `HH:MM`; every label, comparison, `.ics` and JSON-LD time comes from `lib/time.ts`,
never `getUTC*`. Slugs are set once on creation. Event descriptions are plain text
(`lib/text.ts`).

**Actions.** Validation only in the action's Zod schema (read from the form by
`http/forms.ts`), then the write in the action itself. `host()` (`requireHost`
in `actions/guards.ts`): only from a form on a page under `/admin`, with a session;
redirects with `?ok=<code>` (`server/back-office.ts`; the page reads the note with
`backOfficeNote`, `AdminLayout` shows it) and purges the public route cache.
`visitor()`: per-IP rate limit (IP from `CF-Connecting-IP` with
`TRUSTED_PROXY=cloudflare`, else the peer, never `X-Forwarded-For`), honeypot `website`
answered with a fake success, German messages, never an internal error; a `Refusal` is
worded for the visitor. Public forms post to their page and work without JS;
`lib/form.ts` sends them by `fetch` when JS runs.

**Back office.** `/admin`, German, server-rendered, no client script; every write is a
plain `<form method="post" action={formAction('<type>.<name>')}>`. Destructive actions sit
behind `<details>`. Phones first. A new evening is prefilled from the latest
(`suggestEvent`) or copied (`?von=<id>`) and starts as a draft.

**Security.** `ADMIN_PASSWORD` (≥ 12, plain or `Bun.password` hash) and
`CANCEL_LINK_SECRET` (≥ 32) have no fallback; never add one. Sessions: random token in
an `HttpOnly`, `SameSite=Lax` cookie on `/admin`, 30 days, only its hash stored. The
kernel (`http/security.ts`, `crossSiteWrite`) refuses every write whose `Origin` is
neither the public origin nor the host; never remove it. The admin door answers a page
without a session with the sign-in, a write with 401. CSP (`http/security.ts`):
`script-src` lists the sha256 of every inline script, which all come from
`src/scripts/inline.ts`; never `'unsafe-inline'` for scripts. Every response carries
`frame-ancestors`, `object-src`, `base-uri`, `nosniff`, `Referrer-Policy`,
`Permissions-Policy`. New third-party hosts go into the CSP there. JSON-LD escapes `<`.
Logs never carry an address.

**Rendering and caching.** Every page is rendered on request; nothing hydrates. Home,
`/event`, event pages and the other public pages sit in the route cache (`http/cache.ts`:
path-keyed, 64 entries, five minutes plus five of stale-while-revalidate, `X-Cache`) only
when the view set `ctx.publicCache` after complete reads; every write purges it. A failed
read is a 503 with `no-store`; an empty schedule shows "in Planung".
`lib/cache-policy.ts` sets the default `Cache-Control` (`/admin`, `/anmeldung`
`private, no-store`, else `public, max-age=0, must-revalidate`); an answer to a POST is
`private, no-store`. No `s-maxage`. Images are prepared files in `src/assets/images`
(sized and encoded beforehand), copied with a hashed name by the build (`assetUrl()`);
nothing is transformed on request.

**Assets.** `scripts/build.ts` writes `dist/assets`: the stylesheet (Tailwind v4
scanning `src`, then Lightning CSS lowering for the targets there, `light-dark()`
included), `src/client/site.ts` bundled by `Bun.build`, fonts and images, all with a hash
in the name (`immutable`), and `manifest.json`, which the server reads at start
(`lib/assets.ts`). `public/` is served as it is, revalidated by ETag.

**Scheduler.** Plain timers started by `server.ts`: reminders every 15 min
(18:00–22:00 the evening before, else from 10:00 on the day, once per registration),
retention once a Berlin day from 03:00 (`RETENTION_DAYS` ≤ `DEFAULT_RETENTION_DAYS`,
which `/datenschutz` prints; change both together). No `Bun.cron`.

**Email.** Rendered here, sent through listmonk's `/api/tx` in `external` mode
(`server/mailer.ts`, one pass-through template, `LISTMONK_TX_TEMPLATE_ID`; without it nothing
is sent; participants never become subscribers). One
function per mail in `server/mail/`, the shared frame in `mail/frame.ts`. A failed mail
is logged and never fails the sign-up. Participant mails carry the signed cancel link.
Mail colours come from `lib/brand/palette.ts` (held equal to the CSS primitives by
`tests/brand.test.ts`); the brand name only from `src/data/site.json`. listmonk's
templates live in `listmonk-templates/`.

**Generated files.** Favicons, app icons, JSON-LD logo and mail marks come from
`src/lib/brand/logo.ts` (`brand:logo`); never hand-edit them. `public/images/og-*.png`
are plain files: replace by hand and bump `?v=`.

**Tests.** Nothing opens or reads on import. In-process tests pass their own env to
`loadConfig`, use `useDatabase(openDatabase(':memory:'))` and `useMailTransport`.
`test:pages`/`test:browser` run the built server on a sandbox database
(`scripts/sandbox.ts`). To simulate a failed read, rename the table (`breakTable`).

## Design

- Idea: fire and rock. Men in a circle by a fire on a wide evening plain, the front
  place free for the visitor. Stone and basalt grounds, moss, one ember accent; tall,
  heavy, condensed titles on wide bands; thick rules instead of boxes; straight edges,
  cut corners, diagonal section edges; breath as motif (four seconds in, six out).
- Voice: lower the threshold first, then the offer. "du", plain short German, the host
  in the first person. Words: Kreis, Abend, zuhören, reden, atmen, Grundregeln, Platz.
  Never: Reise, Transformation, Energie, Heilung, Raum halten, Safe Space, Community,
  therapy talk, promises, dashes for effect, slogan contrasts, triads. Testimonials
  verbatim. Each point once per page.
- Colours are roles mixed in `theme.css` from five primitives (`--p-paper #efece6`,
  `--p-ink #1a1d1c`, `--p-char #0b0d0c`, `--p-moss #3b4a3a`, `--p-accent #e2491b`),
  mirrored in `lib/brand/palette.ts`, never in markup. The ember is large or drawn
  (≥ 3:1), never small text. Text pairs ≥ 4.5:1 in both modes (`tests/contrast.test.ts`).
  Day/night follow the system (`light-dark()`), `ModeToggle` pins it. Flat grounds: no
  gradient, glow, texture or shadow.
- Layout: content 1280px (`Container`), twelve columns from `lg`, stacked below.
  Breakpoints `sm` 36rem, `md` 48rem, `lg` 64rem, `nav` 68.75rem, `xl` 80rem; splits
  that would squeeze text on a tablet start at `lg`. Spacing only from the tokens
  (`section`, `band`, `group`, `grid`, `gutter`). `Section ground` alternates
  `default` / `alt` / `dark`; `cut="up" | "down"` gives the diagonal edge.
- Type: Big Shoulders Display (titles) and Public Sans, local, preloaded,
  `font-display: optional`, metric-matched fallbacks (`src/styles/fonts.css`). Upper case only in the home statement. Dates: weekday on one
  line, the date whole on the next; bind words that must not part with `⁠`.
- Shapes: no radius anywhere, no shadow, no cards or boxes: rows between thick rules.
  Buttons `cut`, photos `cut-lg`. Fields square, 2px `line-bold`, 3px `danger` when refused.
- Motifs, each one component: `FireCircle`, `BreathPacer`, `SeatBar`, `Lockup`, the
  strike (`data-strike`). Never: mandalas, lotus, chakras, pastel, mountains, stock photos.
- Use the shared components (`EventSummary`, `SeatBar`, `PageIntro`, `Fact`, `Button`,
  `Field` + `FormStatus`, `PrivacyConsent`, `Prose`); do not restyle a copy.
- Motion: physical and slow, CSS only (keyframes in `theme.css`, scroll/view timelines),
  transforms and opacity, CLS 0, no forced reflow, no layout reads at load, nothing
  invisible on the first screen, no scroll-jacking or pointer-following. Reduced motion
  rests everything.
- Styling: utilities in the markup, recipes in `lib/ui.ts`. No `<style>` blocks, no
  component stylesheets; class strings complete and static; never add a class that
  sets a property the component already sets (add a prop). Scripts and states hook onto
  `data-*`, never onto styling classes. No `content-visibility`, no `:has()` on
  `body`/`html`. Keep one-off arbitrary values few.

## Conventions

- Page content and section order live in `src/routes/*.tsx`; sections in
  `components/site/blocks/` get content as props and `children` (a named part is a prop
  of type `Child`). No content collections.
- Brand name from `site.siteName`, canonical URLs from `lib/canonical.ts`, JSON-LD ids
  (`#organization`, `#markus`, `#website`, `#series`) defined once.
- Prefetch: one Speculation Rules block in `SiteLayout`, never `/admin` or `/api`.
- Search: every public page indexed and in the sitemap; `/admin`, the cancel page and the
  404 stay out. An event outside Straubing names its place in the `<title>` (≤ 60 chars).
- Browser code lives beside its component (`Header.client.ts`), finds its markup by
  `data-*`, and is imported once by `src/client/site.ts`, the one client bundle.
- ESLint layout: blank line after declarations, around blocks, before `return`; imports
  grouped (side effects, `node:`/`bun:`, packages, aliases, relative).

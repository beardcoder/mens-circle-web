# CLAUDE.md

Website and back office for the Männerkreis. One [Hono](https://hono.dev) app on Bun:
every area a Hono app of its own, mounted with `app.route`; views in Hono's JSX rendered
on the server (`c.render`), what moves in the browser as Hono client components
(`hono/jsx/dom`, islands), Tailwind CSS v4 built by Vite, SQLite through drizzle-orm,
every write a POST route with Hono's validator middleware, sent by fetch, the back office
behind Hono's basic auth, newsletter and mail delivery in an external listmonk. Stay
with Hono's own middleware and helpers; do not build around them. Production runs one
executable compiled to machine code (`bun compile`). Code, comments and docs are
English; user-facing content is German. Commits follow Conventional Commits (`fix(seo): …`).

## Commands

```bash
bun run dev            # Vite + @hono/vite-dev-server on :4321 (app, CSS and client script reload)
bun run build          # vite build: dist/assets (hashed CSS, client JS, fonts, images), dist/.vite/manifest.json
bun run preview        # build + server.ts as production runs it
bun run compile        # build + build/mens-circle: the server compiled ahead of time (AOT)
bun run check          # tsc --noEmit
bun run lint           # eslint (complexity ≤ 12, max-depth ≤ 4, blank lines, import order)
bun run lint:fix       # eslint --fix, then prettier
bun run format:check   # what CI runs
bun test               # in-process tests
bun run test:pages     # build + production HTML, headers, writes, back office (disposable database)
bun run test:browser   # build + Chromium: console/CSP errors, axe, forms
                       # either against build/mens-circle: SERVER_BINARY=build/mens-circle
bun run brand:logo     # after editing scripts/brand/logo.ts
bun run db:generate    # after editing src/server/db/schema.ts
```

Verify with `check` + `lint` + `format:check` + `test`; CI also compiles and runs
`test:pages` and `test:browser` against the executable. TypeScript stays on 6.x (typescript-eslint refuses 7).
Dependabot auto-merges minor/patch bumps.

## Structure

```
server.ts               production: the app (src/app.tsx) on Bun.serve, the build's manifest,
                        `--health`, scheduler start, graceful shutdown; the entry `bun compile` compiles
vite.config.ts          development (@hono/vite-dev-server serves src/app.tsx) and the asset build
src/app.tsx             the Hono app: middleware (context, secureHeaders, csrf, trailing slash,
                        Cache-Control, ETag, page cache, jsxRenderer with SiteLayout), static files,
                        retired URLs, the pages (app.route), notFound, onError
src/router.tsx          the file router: every file under src/pages (Bun.Glob) at its URL, and the
                        one `c.render` of a page
src/security.ts         the CSP directives and the CSRF check (hono/csrf)
src/pages/              one file per URL, as in Next.js: `index.tsx` is its folder, `[slug]` a
                        parameter, `404.tsx` the unknown path, `_middleware.tsx` guards its folder
                        (admin/: rate limit, basicAuth, AdminLayout); api/ and admin/api/: the writes
src/actions/            the writes: one file per type with its forms' Zod schemas and plain functions
                        (validated input → answer) doing the drizzle writes; fields.ts: the shared
                        field rules; guards.ts: form(schema) (hono/validator), limit(), refuse(),
                        answerWrite (onError), done()
src/server/             db (client, schema, queries: the reads several pages share), cache-storage
                        (the page cache's store), cancel-link, config, mailer (listmonk) +
                        mail/ (one JSX file per mail, frame.tsx), ratelimit (clientIp), scheduler
src/components/         site/, admin/, shared/: JSX components, render props only; a client component
                        is `island(name, Component)` (shared/island.tsx); shared/Form.tsx: the forms
                        (Form, Submit, FormStatus, FieldError), shared/Icon.tsx: every icon
src/client/             site.ts and admin.ts: the islands of the site and of the back office, each
                        rendered by mount.tsx (hono/jsx/dom); built by Vite
src/layouts/            SiteLayout, AdminLayout, PrintLayout (the flyer)
src/lib/                pure code for everyone (event, registration, ics (the `ics` package), event-seo, time, format,
                        text, assets, ui recipes + cx, brand palette) and the page context (page.ts)
scripts/compile.ts      `bun compile` of server.ts with every file it reads at run time (`--asset`)
```

Types of record: events, registrations, participants, testimonials, messages, newsletter.
A read lives in the page that shows it; only reads several pages, writes or the scheduler
share go into `server/db/queries.ts`. A write lives in its handler (`src/actions`). Name functions for what
they do (`findEvent`, `readSchedule`, `takeSeat`). ESLint (`no-restricted-imports`) keeps
components, layouts, `lib` and client code away from `@server/*`, `src/actions`,
`src/pages`, drizzle and Node/Bun modules (type imports pass): pages read and pass
props. Aliases: `@actions`, `@server`, `@lib`, `@components`, `@layouts`, `@data`.

## Rules

**Runtime.** One Bun process (`server.ts`) serving the Hono app; Vite only in
development and for the assets, never bundling the server. No compression in the app
(Coolify proxy and Cloudflare do it). Production is `build/mens-circle` from
`bun run compile`: Bun's ahead-of-time compiler (experimental, Bun 1.5) turns
`server.ts` into machine code and embeds every file read at run time (`--asset`, list in
`scripts/compile.ts`; a new file read from disk goes there; files are read through
`new URL(…, import.meta.url)`). It needs types that check, no macros, and reads no
`.env`; `process.env.NODE_ENV` is `production` in it. Zod runs `jitless` (`src/zod.ts`,
imported first). A package that reads its own folder at run time fails in it. The Docker image builds
it in `oven/bun:1.5-slim` and runs it alone on `debian:trixie-slim` (no Bun, no
node_modules): `PORT` 8090, SQLite on `/data`, runs as `bun`; the health check is
`mens-circle --health` (reads the same `PORT`). `/health` answers 503 when the database
does not. Retired URLs redirect in `src/app.tsx` (301); a trailing slash redirects to the
path without one (`trimTrailingSlash`). More than one replica is not supported
(in-process rate limits, scheduler, SQLite, page cache). `bun run dev` starts no scheduler.

**Views.** JSX compiles against `hono/jsx` (`jsxImportSource`). Hono escapes every text
child and attribute value; markup that is already safe goes in with `raw()` from
`hono/html`: the inline scripts, JSON-LD (escape `<`) and the noscript style.
The router (`src/router.tsx`) puts a page into its layout with `c.render(<Page />,
metadata)` (the `jsxRenderer` of `src/app.tsx` for the site, of
`pages/admin/_middleware.tsx` for the back office; the props are typed in
`src/types/hono.d.ts`); a page never calls it. `currentPage()`
(`lib/page.ts`, Hono's context storage) gives the URL being rendered, also after an
`await`. `true` renders an attribute bare (`data-x="true"` for `data-*`) and `false`
drops it, so an `aria-*` that must read "false" is the string; numbers are numbers
(`tabindex={-1}`). JSX drops the line break between text and an element: write `{' '}`
where a space must stay. Classes with `cx()` (`lib/ui.ts`). Icons are `<Icon name>`.

**Client components.** What moves in the browser is a component with hooks
(`useState`, `useEffect`, `useRef`, `useSyncExternalStore`, `onClick` …), exported as
`island('Name', Component)`: the server renders it like any other inside
`<div data-island data-props class="contents">`, and the browser renders it again there
with `hono/jsx/dom` (`src/client/mount.tsx`); there is no hydration, the client's render
replaces the server's identical markup (CLS 0). Its props are plain JSON (no children,
no functions, nothing from `currentPage()`); it reads nothing from the server. A new
island goes into `src/client/site.ts` or `src/client/admin.ts`. `inBrowser`
(`shared/island.tsx`) marks what only works with the script (shown, `novalidate`); the
server's copy stays inert. A boolean `data-*` the CSS keys on by presence is
`value || undefined` (the server writes `"false"`). Effects may reach outside the island
only by `data-*` (the dock observes `[data-event-title]`). The client build aliases
`hono/jsx` to `hono/jsx/dom` (`vite.config.ts`), the server and `bun run dev` use
`hono/jsx`.

**Pages.** The path of a file under `src/pages` is its URL, as in Next.js:
`event/[slug].tsx` is `/event/:slug`, `event/index.tsx` is `/event`,
`sitemap.xml.tsx` is `/sitemap.xml`. `src/router.tsx` finds them with `Bun.Glob` and
imports them (Bun's bundler embeds every file the template-literal `import()` can reach,
so the compiled executable carries them); a fixed path is registered before a parameter
beside it (`/admin/termine/neu` before `/admin/termine/:id`), a folder's
`_middleware.tsx` (`export const middleware = [...]`) before everything under it. A page
exports `default`, its view: a component that gets what `load` returned
(`Loaded<typeof load>`, `lib/page.ts`) and may read more itself; `metadata`, the props of
its layout, an object or a function of the same data; and, when it needs the request,
`load(c)`, which reads `c.req.param`/`c.req.query` and the database, sets status and
headers, and returns the data or a `Response` (`c.redirect`, `c.text`); a failed read
sets `c.status(503)` and `Cache-Control: no-store`. A file that is not a page
(`sitemap.xml.tsx`, `llms.txt.ts`, `health.ts`, an `.ics`, a `.csv`, the flyer) exports
`GET`, a plain Hono handler. `404.tsx` answers every unknown path. Hono answers HEAD from
GET. The sitemap lists its `sitemapPaths` and the published events. The flyer
(`/event/<slug>/flyer`) is an A4 sheet in `PrintLayout`, light, printed or saved as PDF
by the browser (`@page flyer`).

**Data.** `DATABASE_PATH` (default `./data/mens-circle.db`), opened on first use with
WAL and foreign keys; opening applies `drizzle/`. A schema change is: edit `schema.ts`,
`bun run db:generate`, commit the migration; never edit an applied one. Registration
`status` is `registered` or `cancelled`; a seat holds while `registered` (`seatHeld` in
`schema.ts`). `takeSeat` counts and inserts in one transaction; the public never gets
past full (no waiting list), the host may overbook. An event is a Berlin calendar day
plus `HH:MM`; every label, comparison, `.ics` and JSON-LD time comes from `lib/time.ts`,
never `getUTC*`. Slugs are set once on creation. Event descriptions are plain text
(`lib/text.ts`).

**Writes.** Every write is a file of its own that exports `POST`: the visitors' under
`pages/api/` (`/api/…`), the host's under `pages/admin/api/` (`/admin/api/…`), each its
middleware and an inline handler through Hono's `createHandlers` (`actions/guards.ts`):
`export const POST = createHandlers(limit(…), form(signUpFields), async (c) => c.json(await registration.register(c.req.valid('form'))))`.
`form(schema)` (`actions/guards.ts`) is Hono's validator middleware (`hono/validator`)
with the Zod schema on the posted form: validation only there; the write is a plain
function in `src/actions` that takes the validated input and returns the answer. The
form arrives as text: an empty field is `''`, an unticked box is missing (`checkbox`,
`z.coerce.number`, shared rules in `actions/fields.ts`; a form that only names its row is
`ref`). Every answer is JSON, never stored: `{ to }` where the browser goes next, `{ message }`,
or `{ error, fields }` (the first message per field) with the refusal's status. A refusal
is `throw refuse(status, message)` or `gone(what)`; `answerWrite` (the app's `onError`
for a POST) answers it, and any other error as a plain German sentence, never the error
itself; a refused form is answered 400 by `form()`. A host write answers `done(page, ok)` (`{ to: '<page>?ok=<code>' }`;
the back office's renderer in `pages/admin/_middleware.tsx` reads the note, `AdminLayout`
shows it). A visitor write has `limit(key, max)` (hono-rate-limiter per
address and hour, only accepted writes count; the address from `CF-Connecting-IP` with
`TRUSTED_PROXY=cloudflare`, else the peer, never `X-Forwarded-For`) and the honeypot
`website`, answered with a fake success. Every accepted write empties the page cache
(`src/app.tsx`). Every form is `<Form action="<handler>" name="<name>" id>`
(`components/shared/Form.tsx`) inside an island: it sends itself by fetch, follows
`{ to }`, empties itself after a `{ message }` (`onSuccess` for more), and shows the
answer in its `<FormStatus>` and each field's `<FieldError>` (in `Field`,
`PrivacyConsent`), marking the refused controls `aria-invalid` and focusing the topmost;
a back-office form without a line of its own (`note`) answers in the page's `PageNote`.
`<Submit>` is its button. A one-button host write is `<Action>`
(`components/admin/Action.tsx`). Forms need JavaScript.

**Back office.** `/admin`, German, server-rendered, with its own script
(`src/client/admin.ts`) for its forms; every write is a form to its handler under
`/admin/api/…`. Behind Hono's
`basicAuth`: any user name and `ADMIN_PASSWORD` (`pages/admin/_middleware.tsx`); the browser keeps
them until it closes, so there is no sign-out. Failed attempts are rate-limited (20 per
quarter hour and address). Without the password a page answers 401 with the browser's
sign-in, a write 401 JSON. Destructive writes sit behind `<details>`. Phones first. A new
evening is prefilled from the latest (`suggestEvent`) or copied (`?von=<id>`) and starts
as a draft.

**Security.** `ADMIN_PASSWORD` (≥ 12, plain or `Bun.password` hash) and
`CANCEL_LINK_SECRET` (≥ 32) have no fallback; never add one. Hono's `csrf`
(`sameSiteWrites` in `src/security.ts`) refuses every form write that is neither
`Sec-Fetch-Site: same-origin` nor from the public origin or the host; never remove it.
`secureHeaders` (`src/app.tsx`) sets the CSP (`src/security.ts`): `script-src` lists the
sha256 of every inline script, which all come from `src/scripts/inline.ts`; never
`'unsafe-inline'` for scripts. Every response carries `frame-ancestors`, `object-src`,
`base-uri`, `nosniff`, `Referrer-Policy`, `Permissions-Policy`; a route's own header
stands (`overwrite: false`). New third-party hosts go into the CSP there. JSON-LD
escapes `<`. Logs never carry an address.

**Rendering and caching.** Every page is rendered on request; only the islands render
again in the browser. The
public pages and files (`cachedPaths` in `src/app.tsx`) go through Hono's cache
middleware (`hono/cache`), keyed by path: a 200 without `private`/`no-store` is kept,
in memory (`server/cache-storage.ts`, the `caches` Bun lacks: 64 entries, five minutes),
and every accepted write empties it. A failed read is a 503 with `no-store` and never
kept; an empty schedule shows "in Planung". `cacheControlForRoute` (`src/app.tsx`) sets the default
`Cache-Control` (`/admin`, `/anmeldung` `private, no-store`, else `public, max-age=0,
must-revalidate`); an answer to a POST is `private, no-store`. Hono's `etag` on every
GET. No `s-maxage`. Images are prepared files in `src/assets/images` (sized and encoded
beforehand), copied with a hashed name by the build (`assetUrl()`); nothing is
transformed on request.

**Assets.** `vite build` (`vite.config.ts`) writes `dist/assets`: the stylesheet
(`@tailwindcss/vite` scanning `src`, then Lightning CSS lowering for the targets there,
`light-dark()` included), `src/client/site.ts` and `src/client/admin.ts` (their shared
chunk, the client runtime, is preloaded by the layouts), the fonts the CSS names (relative
`url()`) and the images, all with a hash in the name (served `immutable`), and
`dist/.vite/manifest.json`, which `server.ts` reads at start (`lib/assets.ts` maps a
source path to its built file). Without a manifest (development) the layouts link the
sources and Vite's client. `public/` is served as it is (`serveStatic`), revalidated by
ETag.

**Scheduler.** Plain timers started by `server.ts`: reminders every 15 min
(18:00–22:00 the evening before, else from 10:00 on the day, once per registration),
retention once a Berlin day from 03:00 (`RETENTION_DAYS` ≤ `DEFAULT_RETENTION_DAYS`,
which `/datenschutz` prints; change both together). No `Bun.cron`.

**Email.** Rendered here, sent through listmonk's `/api/tx` in `external` mode
(`server/mailer.ts`, one pass-through template, `LISTMONK_TX_TEMPLATE_ID`; without it nothing
is sent; participants never become subscribers). One file and function per mail in
`server/mail/` (hono/jsx for the HTML, the text beside it), the shared frame in `mail/frame.tsx`
(Outlook's conditional comments as `raw()`). A failed mail
is logged and never fails the sign-up. Participant mails carry the signed cancel link.
Mail colours come from `lib/brand/palette.ts` (held equal to the CSS primitives by
`tests/brand.test.ts`); the brand name and the contact address only from `src/data/site.json`. listmonk's
templates live in `listmonk-templates/`.

**Generated files.** Favicons, app icons and the JSON-LD logo come from
`scripts/brand/logo.ts` (`brand:logo`); never hand-edit them. `public/images/og-*.png`
are plain files: replace by hand and bump `?v=`.

**Tests.** Nothing opens or reads on import. In-process tests pass their own env to
`loadConfig` or set `config`, use `useDatabase(openDatabase(':memory:'))` and
`useMailTransport`, and send requests with `app.request()` (basic auth as an
`Authorization` header; Bun's server as the env for the peer address).
`test:pages`/`test:browser` run the built server on a sandbox database
(`scripts/sandbox.ts`). To simulate a failed read, rename the table (`breakTable`).

## Design

- Idea: one evening by the fire. Men sit in a circle on a wide plain, one speaks, the
  front place is free for the visitor. Behind them flat rings spread over the sky: by day
  round a low sun, by night round the moon (its real phase). The home page opens in the
  evening and closes at night. Printed-poster look: flat cut shapes, tall, heavy,
  condensed titles, thick rules instead of boxes, cut corners, diagonal section edges;
  breath as motif (four seconds in, six out: the rings, the pacer).
- Voice: lower the threshold first, then the offer. "du", plain short German, the host
  in the first person. Words: Kreis, Abend, zuhören, reden, atmen, Grundregeln, Platz.
  Never: Reise, Transformation, Energie, Heilung, Raum halten, Safe Space, Community,
  therapy talk, promises, dashes for effect, slogan contrasts, triads. Testimonials
  verbatim. Each point once per page.
- Colours are roles mixed in `theme.css` from six primitives (`--p-paper #efece6`,
  `--p-ink #1a1d1c`, `--p-char #0b0d0c`, `--p-moss #3b4a3a`, `--p-accent #e2491b`,
  `--p-glow #f4c9a8`), mirrored in `lib/brand/palette.ts`, never in markup. The ember is
  large or drawn (≥ 3:1), never small text; on moss `--color-accent` is the glow. Text
  pairs ≥ 4.5:1 in both modes, on every ring of the sky too (`tests/contrast.test.ts`).
  The scene's colours are `--scene-*`, declared by the `scene` utility on the drawing
  itself so a dark section around it gives the night; a section with text over the sky
  takes `on-scene` (stronger links and muted text). Text never lies over the disc: the
  space below it is `pb-land`. Day/night follow the system (`light-dark()`), `ModeToggle`
  pins it. Flat grounds: light comes in steps, no gradient, blur, texture or shadow.
- Layout: content 1280px (`Container`), twelve columns from `lg`, stacked below.
  Breakpoints `sm` 36rem, `md` 48rem, `lg` 64rem, `nav` 68.75rem, `xl` 80rem; splits
  that would squeeze text on a tablet start at `lg`. Spacing only from the tokens
  (`section`, `band`, `group`, `grid`, `gutter`, `land`). Everything starts and ends on
  the container's edges. `Section ground` alternates `default` / `alt` / `dark` / `moss`
  (one moss section a page); `cut="up" | "down"` gives the diagonal edge.
- Type: Big Shoulders Display (titles) and Public Sans, local, preloaded,
  `font-display: optional`, metric-matched fallbacks (`src/styles/fonts.css`). Upper case only in the home statement. Dates: weekday on one
  line, the date whole on the next; bind words that must not part with `⁠`.
- Shapes: no radius anywhere, no shadow, no cards or boxes: rows between thick rules.
  No coloured stripe beside a text. Buttons `cut`, photos `cut-lg`. Fields square, 2px `line-bold`, 3px `danger` when refused.
- Motifs, each one component: `FireCircle` (the scene, geometry in `lib/fire-scene.ts`;
  with `seats` every taken place has a man), `Rings` (the sky behind a page title),
  `NightScene` (the closing section), `StepDiagram` (the circle from above, one per step),
  `BreathPacer`, `SeatBar` (a man per place), `Lockup`, the strike (`data-strike`). Never: mandalas, lotus, chakras, pastel, mountains, stock photos.
- Use the shared components (`EventSummary`, `SeatBar`, `PageIntro`, `Fact`, `Button`,
  `Icon`, `Form` + `Field` + `Submit` + `FormStatus`, `PrivacyConsent`, `Prose`); do not
  restyle a copy.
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

- Page content and section order live in `src/pages/**/*.tsx`; sections in
  `components/site/blocks/` get content as props and `children` (a named part is a prop
  of type `Child`). No content collections.
- Brand name from `site.siteName`, the canonical URL from the page's path (`SeoHead`), JSON-LD ids
  (`#organization`, `#markus`, `#website`, `#series`) defined once.
- Prefetch: one Speculation Rules block in `SiteLayout`, never `/admin` or `/api`.
- Search: every public page indexed and in the sitemap; `/admin`, the cancel page, the
  flyers and the 404 stay out. An event outside Straubing names its place in the `<title>` (≤ 60 chars).
- Browser code lives in its component (a client component, `island()`); a page's islands
  are listed once in `src/client/site.ts` or `src/client/admin.ts`.
- No comments in code, styles or configuration: names and structure say what a thing
  does, CLAUDE.md and the README say why. Only tool directives stay (`eslint-disable`,
  `@ts-expect-error`, `@vite-ignore`, `# syntax=`) and Outlook's conditional comments in
  the mails.
- ESLint layout: blank line after declarations, around blocks, before `return`; imports
  grouped (side effects, `node:`/`bun:`, packages, aliases, relative).

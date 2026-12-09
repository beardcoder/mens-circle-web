# Männerkreis Niederbayern / Straubing

Website and back office for the Männerkreis in Straubing: evenings, sign-ups, the
people on them and the voices of those who came. One Bun process, one SQLite file, one
Docker image, deployed with Coolify.

## What it includes

- Public site: home, the schedule, a page per evening with live seats, sign-up (also
  without JavaScript), `.ics` and a printable flyer
- Back office at `/admin` (phones first): evenings, sign-ups, people, voices, messages
  to everyone on an evening, CSV export
- Mails over SMTP: confirmation, reminder, the host's messages, a note to the host
- Scheduler inside the server: reminders and deletion of old sign-ups
- Newsletter sign-up into an external listmonk
- Canonical URLs, JSON-LD, sitemaps, `llms.txt`; `/admin` and the cancel page stay out
  of the index
- Security headers and CSP, an origin check on every write, a per-IP rate limit on
  public forms

## Public site

| Route                               | Purpose                                                   |
| ----------------------------------- | --------------------------------------------------------- |
| `/`                                 | the evening, breathing, questions, the next date          |
| `/event`                            | every upcoming evening                                    |
| `/event/[slug]`                     | one evening: facts, seats, sign-up (answers the POST too) |
| `/event/[slug]/flyer.pdf`           | the evening's flyer                                       |
| `/flyer.pdf`                        | the flyer of the next evening                             |
| `/warum-ich-den-maennerkreis-leite` | the host in the first person                              |
| `/teile-deine-erfahrung`            | send a voice (testimonial)                                |
| `/anmeldung/absagen`                | cancel through the signed link from the mail              |
| `/impressum`, `/datenschutz`        | legal pages (prerendered)                                 |
| `/api/public/events/[slug]`         | live seats as JSON (no participant data)                  |
| `/api/public/events/[slug]/ics`     | the evening as `.ics`                                     |
| `/sitemap.xml`, `/llms.txt`         | for search engines and language models                    |
| `/health`                           | 503 when the database does not answer                     |

## Back office

Server-rendered Astro pages in German without client script; every write is a plain
form posting to an Astro Action.

| Route                                         | Purpose                                                  |
| --------------------------------------------- | -------------------------------------------------------- |
| `/admin/login`                                | sign in with `ADMIN_PASSWORD`                            |
| `/admin`                                      | overview                                                 |
| `/admin/termine`                              | evenings                                                 |
| `/admin/termine/neu`                          | a new evening, prefilled from the latest (`?von=<id>`)   |
| `/admin/termine/[id]`                         | who is signed up, seat by hand, cancel, restore, message |
| `/admin/termine/[id]/bearbeiten`              | edit an evening                                          |
| `/admin/termine/[id]/teilnehmer.csv`          | the list as CSV                                          |
| `/admin/teilnehmer`, `/admin/teilnehmer/[id]` | people and their sign-ups                                |
| `/admin/stimmen`                              | voices waiting to be published                           |

A new evening starts as a draft. A full evening takes no public sign-ups (no waiting
list); the host may overbook.

## Stack

| Area       | Technology                                                     |
| ---------- | -------------------------------------------------------------- |
| Framework  | Astro 7, SSR, no hydration on public pages                     |
| Runtime    | Bun, `@igloczek/astro-bun-adapter`, `server.ts` on `Bun.serve` |
| Styling    | Tailwind CSS v4 (`src/styles/theme.css`)                       |
| Database   | SQLite on `bun:sqlite`, drizzle-orm, migrations in `drizzle/`  |
| Writes     | Astro Actions, validated with Zod                              |
| Mail       | nodemailer over SMTP                                           |
| PDF        | pdfkit                                                         |
| Newsletter | listmonk (external)                                            |
| Tests      | `bun test`, Playwright with Chromium and axe                   |
| Deployment | Docker (`oven/bun:1.4-slim`), Coolify                          |

## Project structure

```text
server.ts                    Bun.serve() around the adapter: security headers, shutdown
astro.config.mjs             CSP, redirects of retired URLs, adapter, sitemap
drizzle/                     migrations, applied when the database opens

src/
  middleware.ts              origin check, /admin session gate, scheduler start
  pages/                     routes only: read params, call a feature, render
  actions/                   every write, one file per type; guards.ts
  features/<type>/           validation.ts (Zod), pure views, server.ts (reads + writes)
    events/                  + seo.ts, ics.ts, seats.ts, flyer.ts
    registrations/
    participants/
    testimonials/
    messages/
    newsletter/
  server/                    db/, auth, config, mailer + mail/, rate limit, scheduler
  components/
    site/                    header, footer, blocks/, event/, forms/, brand/, ui/
    admin/                   back-office rows and forms
    shared/                  used by both
  layouts/                   SiteLayout, AdminLayout
  lib/                       pure code: time, format, text, html, ui recipes, brand/
  data/                      site.json (name, contact), navigation.json
  icons/                     SVG files
  scripts/                   inline head scripts, speculation rules
  styles/                    theme.css (tokens), global.css
  assets/                    fonts, images, mail and PDF fonts

scripts/                     operational scripts run by hand (brand-logo.ts)

tests/
  events/                    meta, status, flyer, ics, seats
  registrations/             sign-up flow, reminders, retention
  brand/                     logo, palette, contrast, theme tokens
  server/                    config, db, origin, rate limit, session
  lib/                       cache policy, time
  e2e/                       built server: pages.ts, browser.ts, sandbox.ts

listmonk-templates/          the newsletter's campaign template
```

The rules behind this layout (what may import what, naming, design) are in
[`CLAUDE.md`](CLAUDE.md).

## Getting started

```bash
bun install
cp .env.example .env   # ADMIN_PASSWORD, CANCEL_LINK_SECRET; SMTP and listmonk if you want mails
bun run dev            # http://localhost:4321, back office at /admin
```

The database is `./data/mens-circle.db` (`DATABASE_PATH`), created on first use. Without
`EMAIL_SMTP_HOST` no mail leaves; the log names what would have been sent.

## Commands

| Command                | Purpose                                                       |
| ---------------------- | ------------------------------------------------------------- |
| `bun run dev`          | development server                                            |
| `bun run build`        | production build (Astro on Bun; Sharp sizes images)           |
| `bun run start`        | run the built server                                          |
| `bun run check`        | `astro check`                                                 |
| `bun run lint`         | ESLint; `lint:fix` also runs Prettier                         |
| `bun run format:check` | Prettier, as CI runs it; `format` writes                      |
| `bun test`             | every test under `tests/` except `e2e/`                       |
| `bun run test:pages`   | build, then production HTML, headers and the back office      |
| `bun run test:browser` | build, then Chromium: console and CSP errors, axe, forms      |
| `bun run db:generate`  | after editing `src/server/db/schema.ts`: the next migration   |
| `bun run brand:logo`   | after editing `src/lib/brand/logo.ts`: favicons, icons, marks |

## Verification

Before a commit: `bun run check && bun run lint && bun run format:check && bun test`.
CI also runs the build, `test:pages` and `test:browser`; both end-to-end checks start
the built server on a disposable database (`tests/e2e/sandbox.ts`).

## Deployment (Coolify)

1. Dockerfile resource, persistent volume on `/data`, port `8090`.
2. Build variables: `PUBLIC_SITE_URL`; for analytics `PUBLIC_UMAMI_ID` and `PUBLIC_UMAMI_ENDPOINT`.
   The server runs as `bun` (uid 1000); the entrypoint hands a root-owned `/data`
   volume (from an older image) to it on start.
3. Runtime variables:

| Variable                                                  | Purpose                                                     |
| --------------------------------------------------------- | ----------------------------------------------------------- |
| `APP_URL`                                                 | public URL for mail links and .ics                          |
| `TRUSTED_PROXY`                                           | `cloudflare` or `none`: source of the form rate-limit IP    |
| `RETENTION_DAYS`                                          | delete registrations N days after the event (≤ 30)          |
| `ADMIN_PASSWORD`                                          | the back office's password, ≥ 12 characters (or a Bun hash) |
| `DATABASE_PATH`                                           | the SQLite file; `/data/mens-circle.db` in the image        |
| `CANCEL_LINK_SECRET`                                      | ≥ 32 random characters; signs the cancel links              |
| `EMAIL_SMTP_HOST`, `_PORT`, `_USER`, `_PASS`, `_FROM`     | SMTP for every mail the site sends                          |
| `MAIL_ADMIN_ADDRESS`, `MAIL_CONTACT_ADDRESS`              | who hears of registrations; the address mails name          |
| `LISTMONK_URL`, `LISTMONK_API_USER`, `LISTMONK_API_TOKEN` | listmonk API (URL without `/api`), newsletter only          |
| `LISTMONK_LIST_IDS`                                       | numeric newsletter list IDs, comma-separated                |
| `PUBLIC_UMAMI_ID`, `PUBLIC_UMAMI_ENDPOINT`                | analytics at build time; none unless both are set           |

4. Open `/admin` and sign in with `ADMIN_PASSWORD`.
5. No scheduled task: reminders and deletion run inside the server.

The server opens `/data/mens-circle.db`, creates it if missing and applies the
migrations in `drizzle/` on start.

## Operations

| When         | What                                                                                           |
| ------------ | ---------------------------------------------------------------------------------------------- |
| every 15 min | reminder pass; mails leave only 18:00–22:00 Berlin the evening before or from 10:00 on the day |
| daily        | from 03:00 Berlin: registrations `RETENTION_DAYS` (≤ 30) after their event are deleted         |

A person whose last registration is deleted is removed with it.
Back up `/data` (the database) with Coolify's volume backups, and before
every rollout; the previous image stays a rollback while the schema is unchanged. Run
anything by hand in the container as `bun` (`docker exec -u bun`), so the database and its
WAL files keep one owner.

- HSTS belongs at the edge: `Strict-Transport-Security: max-age=31536000; includeSubDomains`
  in Cloudflare or the Coolify proxy, once every subdomain serves HTTPS.

## Where things live

| What                             | Where                                                                    |
| -------------------------------- | ------------------------------------------------------------------------ |
| page content and section order   | `src/pages/*.astro`                                                      |
| section markup                   | `src/components/site/blocks/` (content as props and slots)               |
| dates, seats, voices on the site | `src/features/events/server.ts`, read server-side, no hydration          |
| route cache                      | Astro `memoryCache()`, 64 entries, 5 min + 5 min stale, purged on writes |
| default `Cache-Control`, CSRF    | `src/middleware.ts`, `src/lib/cache-policy.ts`                           |
| participant mails                | `src/server/mail/`, sent by `src/server/mailer.ts`                       |
| site settings, navigation        | `src/data/site.json`, `src/data/navigation.json`                         |
| legal pages                      | `src/pages/impressum.astro`, `src/pages/datenschutz.astro`               |
| design rules                     | `CLAUDE.md` ("Design")                                                   |
| newsletter template              | `listmonk-templates/` (the list itself lives in listmonk)                |

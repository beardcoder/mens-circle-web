# Männerkreis Niederbayern / Straubing

Website for the Männerkreis, a [Hono](https://hono.dev) app on Bun with its own back
office (`/admin`): events, registrations, people and voices live in one SQLite file
(drizzle-orm on `bun:sqlite`, migrations in `drizzle/`). Every URL is a file under
`src/pages/`, as in Next.js (`event/[slug].tsx` is `/event/:slug`): a page reads from the
database, and the router (`src/router.tsx`) renders it with Hono's JSX into its layout on
the server; what moves in the browser (the menu, the
display option, every form) is a Hono client component (`hono/jsx/dom`), rendered again
in the browser as an island. Every write is a file under `src/pages/api/` or
`src/pages/admin/api/` exporting `POST` with Hono's validator middleware, its work in
`src/actions/` (one file per type), sent by fetch and
answered with JSON. The back office sits behind Hono's basic auth and
is built from the site's own components; the site renders its mails itself and sends
them through listmonk (confirmation, reminder, the host's messages to an evening). The
newsletter list lives in an external listmonk. Vite serves the app in development and
builds the stylesheet, the client scripts (site and back office), fonts and images; in production one Bun
process serves everything (`server.ts`), one executable compiled to machine code with
`bun compile`, in one Docker image deployed with Coolify.

## Development

```bash
bun install
cp .env.example .env   # ADMIN_PASSWORD, CANCEL_LINK_SECRET; listmonk if you want mails
bun run dev            # Vite: http://localhost:4321, back office at /admin (any user name, ADMIN_PASSWORD)
```

The development server is Vite with `@hono/vite-dev-server` (the app, stylesheet and
client script reload on change); it starts no scheduler. `bun run preview` builds and runs
`server.ts` as production does.

```bash
bun run check && bun run lint && bun test   # types, lint, tests
bun run test:pages                          # production HTML and the back office on a disposable database; builds first
bun run test:browser                        # Chromium, axe and forms; builds first
bun run format                              # prettier
bun run build                               # vite build: dist/assets (hashed CSS, client JS, fonts, images), dist/.vite/manifest.json
bun run compile                             # build + build/mens-circle: the server compiled ahead of time, files embedded
bun run db:generate                         # after editing src/server/db/schema.ts: the next migration in drizzle/
```

The database is `./data/mens-circle.db` (`DATABASE_PATH`), created on first use. Without
listmonk (`LISTMONK_*`, `LISTMONK_TX_TEMPLATE_ID`) no mail leaves; the log names what would have been sent.

## Deployment (Coolify)

1. Dockerfile resource, persistent volume on `/data`, port `8090`. The image builds
   `build/mens-circle` (`bun run compile`) and runs only that executable on Debian slim.
2. `PUBLIC_SITE_URL`, `PUBLIC_UMAMI_ID` and `PUBLIC_UMAMI_ENDPOINT` may be build or
   runtime variables; the server reads them at start. The server runs as `bun` (uid 1000); the entrypoint hands a root-owned `/data`
   volume (from an older image) to it on start.
3. Runtime variables:

| Variable                                                  | Purpose                                                                        |
| --------------------------------------------------------- | ------------------------------------------------------------------------------ |
| `APP_URL`                                                 | public URL for mail links and .ics                                             |
| `TRUSTED_PROXY`                                           | `cloudflare` or `none`: source of the form rate-limit IP                       |
| `RETENTION_DAYS`                                          | delete registrations N days after the event (≤ 30)                             |
| `ADMIN_PASSWORD`                                          | the back office's password, ≥ 12 characters (or a Bun hash)                    |
| `DATABASE_PATH`                                           | the SQLite file; `/data/mens-circle.db` in the image                           |
| `CANCEL_LINK_SECRET`                                      | ≥ 32 random characters; signs the cancel links                                 |
| `MAIL_ADMIN_ADDRESS`                                      | who hears of registrations (mails name `contactEmail` in `src/data/site.json`) |
| `LISTMONK_URL`, `LISTMONK_API_USER`, `LISTMONK_API_TOKEN` | listmonk API (URL without `/api`), newsletter and mails                        |
| `LISTMONK_TX_TEMPLATE_ID`                                 | id of `listmonk-templates/tx-site-mail.html` in listmonk                       |
| `LISTMONK_LIST_IDS`                                       | numeric newsletter list IDs, comma-separated                                   |
| `PUBLIC_UMAMI_ID`, `PUBLIC_UMAMI_ENDPOINT`                | analytics; none unless both are set                                            |

4. Open `/admin`; the browser asks for a user name (any) and `ADMIN_PASSWORD` (basic auth;
   it remembers them until it is closed).
5. No scheduled task: reminders and deletion run inside the server.

### The database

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
WAL files keep one owner. The image has no Bun CLI; `/app/mens-circle --health` asks the
running server for `/health`.

- HSTS belongs at the edge: `Strict-Transport-Security: max-age=31536000; includeSubDomains`
  in Cloudflare or the Coolify proxy, once every subdomain serves HTTPS.

## Content

- Events, registrations, people, voices: `/admin` (works on a phone). A new evening is
  prefilled from the latest one and starts as a draft. An evening's page lists who is
  signed up (call, WhatsApp, mail, a private note), seats someone by hand, cancels or
  restores a seat, exports the list as CSV and sends a message to everyone on it. A full
  evening takes no public sign-ups (no waiting list). A submitted voice waits under
  "Stimmen" until it is published.
- Page content and section order: directly in `src/pages/**/*.tsx`
- Section markup: `src/components/site/blocks/`; content arrives as explicit props and children at its page location
- Home, `/event` and event pages: server-rendered dates, seats and approved voices from the database
  (`src/server/db/queries.ts`); only the client components render again in the browser
  (`src/client/`)
- Page cache: Hono's cache middleware on the public paths (`src/app.tsx`), keyed by path,
  kept in memory (`src/server/cache-storage.ts`, 64 entries, 5 minutes), emptied by every
  accepted write
- Security headers, CSP, the CSRF check and the default `Cache-Control`: `src/app.tsx`, `src/security.ts`
- Participant mails: `src/server/mail/`, sent through listmonk's `/api/tx` (`src/server/mailer.ts`)
- Design rules: `CLAUDE.md` ("Design")
- Calendar file of an evening: `/api/public/events/<slug>/ics`
- Legal pages: `src/pages/impressum.tsx`, `src/pages/datenschutz.tsx`
- Site settings, navigation: `src/data/site.json`, `src/data/navigation.json`
- Newsletter: listmonk admin; its templates are in `listmonk-templates/`

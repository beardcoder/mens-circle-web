# Männerkreis Niederbayern / Straubing

Website for the Männerkreis, on Bun alone, with its own back office (`/admin`): events,
registrations, people and voices live in one SQLite file (drizzle-orm on `bun:sqlite`,
migrations in `drizzle/`). `src/app.ts` maps every URL to its handlers: a page in
`src/routes/` reads from the database and renders JSX to HTML on the server
(`@kitajs/html`); every write is a POST handler in `src/actions/`, one file per type with
its form's rules, sent by fetch and answered with JSON. The admin is built from the
site's own components, and the site renders its mails itself and sends them through
listmonk (confirmation, reminder, the host's messages to an evening). The newsletter list
lives in an external listmonk. One Bun process serves everything on `Bun.serve` and its
router (`server.ts`, the wrapper in `src/http/`); in production it is one executable,
compiled to machine code with `bun compile`, in one Docker image deployed with Coolify.

## Development

```bash
bun install
cp .env.example .env   # ADMIN_PASSWORD, CANCEL_LINK_SECRET; listmonk if you want mails
bun run dev            # http://localhost:4321, back office at /admin
```

```bash
bun run check && bun run lint && bun test   # types, lint, tests
bun run test:pages                          # production HTML and the back office on a disposable database; builds first
bun run test:browser                        # Chromium, axe and forms; builds first
bun run format                              # prettier
bun run build                               # dist/assets: hashed CSS (Tailwind + Lightning CSS), client JS, fonts, images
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

| Variable                                                  | Purpose                                                     |
| --------------------------------------------------------- | ----------------------------------------------------------- |
| `APP_URL`                                                 | public URL for mail links and .ics                          |
| `TRUSTED_PROXY`                                           | `cloudflare` or `none`: source of the form rate-limit IP    |
| `RETENTION_DAYS`                                          | delete registrations N days after the event (≤ 30)          |
| `ADMIN_PASSWORD`                                          | the back office's password, ≥ 12 characters (or a Bun hash) |
| `DATABASE_PATH`                                           | the SQLite file; `/data/mens-circle.db` in the image        |
| `CANCEL_LINK_SECRET`                                      | ≥ 32 random characters; signs the cancel links              |
| `MAIL_ADMIN_ADDRESS`, `MAIL_CONTACT_ADDRESS`              | who hears of registrations; the address mails name          |
| `LISTMONK_URL`, `LISTMONK_API_USER`, `LISTMONK_API_TOKEN` | listmonk API (URL without `/api`), newsletter and mails     |
| `LISTMONK_TX_TEMPLATE_ID`                                 | id of `listmonk-templates/tx-site-mail.html` in listmonk    |
| `LISTMONK_LIST_IDS`                                       | numeric newsletter list IDs, comma-separated                |
| `PUBLIC_UMAMI_ID`, `PUBLIC_UMAMI_ENDPOINT`                | analytics; none unless both are set                         |

4. Open `/admin` and sign in with `ADMIN_PASSWORD`.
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
- Page content and section order: directly in `src/routes/*.tsx`
- Section markup: `src/components/site/blocks/`; content arrives as explicit props and children at its page location
- Home, `/event` and event pages: server-rendered dates, seats and approved voices from the database
  (`src/server/db/queries.ts`); no content hydration
- Route cache: `src/http/cache.ts` (path-keyed, 64 entries), 5 minutes + 5 minutes
  stale-while-revalidate, purged by every sign-up and every write in the back office
- Default `Cache-Control` and the CSRF origin check: `src/http/app.ts`, `src/http/security.ts`, `src/lib/cache-policy.ts`
- Participant mails: `src/server/mail/`, sent through listmonk's `/api/tx` (`src/server/mailer.ts`)
- Design rules: `CLAUDE.md` ("Design")
- Live seats: `/api/public/events/<slug>` (no address details, no participant data, `no-store` on errors)
- Legal pages: `src/routes/impressum.tsx`, `src/routes/datenschutz.tsx`
- Site settings, navigation: `src/data/site.json`, `src/data/navigation.json`
- Newsletter: listmonk admin; its templates are in `listmonk-templates/`

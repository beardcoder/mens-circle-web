# Männerkreis Niederbayern / Straubing

Website for the Männerkreis. Astro 7 on the Bun runtime with its own back office
(`/admin`): events, registrations, people and voices live in one SQLite file
(drizzle-orm on `bun:sqlite`, queries and use cases per type in `src/features/<type>/server/`,
migrations in `drizzle/`), the admin is server-rendered Astro pages whose forms post to
Astro Actions (`src/actions/`, one file per type), built from the site's own components, and the site sends its mails itself over SMTP (confirmation, reminder, the
host's messages to an evening). The newsletter list lives in an external listmonk. One
Bun process serves everything through `@igloczek/astro-bun-adapter` on Bun's native HTTP
server (`server.ts`); one Docker image, deployed with Coolify.

## Development

```bash
bun install
cp .env.example .env   # ADMIN_PASSWORD, CANCEL_LINK_SECRET; SMTP and listmonk if you want mails
bun run dev            # http://localhost:4321, back office at /admin
```

```bash
bun run check && bun run lint && bun test   # types, lint, tests
bun run test:pages                          # production HTML and the back office on a disposable database; builds first
bun run test:browser                        # Chromium, axe and forms; builds first
bun run format                              # prettier
bun run build                               # runs Astro on Bun; Sharp sizes images at build time
bun run db:generate                         # after editing src/server/db/schema.ts: the next migration in drizzle/
```

The database is `./data/mens-circle.db` (`DATABASE_PATH`), created on first use. Without
`EMAIL_SMTP_HOST` no mail leaves; the log names what would have been sent.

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

### The database

The server opens `/data/mens-circle.db` and creates whatever is missing. The file of the
first back office (same name, same tables) is taken over as it is: put it on the volume
and start. Nothing is read from EmDash's `emdash.db`; it can be deleted together with
`sessions/` once nothing in it is needed any more.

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

## Content

- Events, registrations, people, voices: `/admin` (works on a phone). A new evening is
  prefilled from the latest one and starts as a draft. An evening's page lists who is
  signed up (call, WhatsApp, mail, a private note), seats someone by hand, cancels or
  restores a seat, exports the list as CSV and sends a message to everyone on it. A full
  evening takes no public sign-ups (no waiting list). A submitted voice waits under
  "Stimmen" until it is published.
- Page content and section order: directly in `src/pages/*.astro`
- Section markup: `src/components/site/blocks/`; content arrives as explicit props and slots at its page location
- Home, `/event` and event pages: server-rendered dates, seats and approved voices from the database
  (`src/features/events/server/public-reads.ts`); no content hydration
- Route cache: Astro's `memoryCache()` (path-keyed, 64 entries), 5 minutes + 5 minutes
  stale-while-revalidate, purged by every sign-up and every write in the back office
- Default `Cache-Control` and the CSRF origin check: `src/middleware.ts`, `src/lib/cache-policy.ts`
- Participant mails: `src/server/mail/`, sent over SMTP (`src/server/mailer.ts`)
- Design rules: `CLAUDE.md` ("Design")
- Live seats: `/api/public/events/<slug>` (no address details, no participant data, `no-store` on errors)
- Legal pages: `src/pages/impressum.astro`, `src/pages/datenschutz.astro` (prerendered)
- Site settings, navigation: `src/data/site.json`, `src/data/navigation.json`
- Newsletter: listmonk admin; its campaign template is in `listmonk-templates/`

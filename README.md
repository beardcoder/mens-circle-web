# Männerkreis Niederbayern / Straubing

Website for the Männerkreis. One Rust binary (axum, maud, rusqlite) serves the pages,
the forms, its own back office (`/admin`) and every static file: events,
registrations, people and voices live in one SQLite file, the admin is server-rendered
from the site's own components, and the site sends its mails itself over SMTP
(confirmation, reminder, the host's messages to an evening). The newsletter list lives
in an external listmonk. The stylesheet is built by the Tailwind standalone CLI in
`build.rs` and embedded with every asset; one Docker image, deployed with Coolify.

## Development

```bash
scripts/tailwind.sh    # once: fetches the Tailwind CLI into bin/ (or set TAILWINDCSS)
cp .env.example .env   # ADMIN_PASSWORD, CANCEL_LINK_SECRET; SMTP and listmonk if you want mails
cargo run              # http://localhost:8090, back office at /admin
```

```bash
cargo fmt --check && cargo clippy --all-targets -- -D warnings && cargo test
cargo build --release  # REQUIRE_CSS=1 makes a missing Tailwind CLI an error
echo '…' | cargo run -q -- hash-password   # an argon2id hash for ADMIN_PASSWORD
```

The database is `./data/mens-circle.db` (`DATABASE_PATH`), created on first use. Without
`EMAIL_SMTP_HOST` no mail leaves; the log names what would have been sent.

## Deployment (Coolify)

1. Dockerfile resource, persistent volume on `/data`, port `8090`.
2. No build variables: everything is read at start. The server runs as `app` (uid 1000,
   the uid Bun's image used); the entrypoint hands a root-owned `/data` volume (from an
   older image) to it on start.
3. Variables:

| Variable                                                  | Purpose                                                     |
| --------------------------------------------------------- | ----------------------------------------------------------- |
| `APP_URL`                                                 | public URL for mail links and .ics                          |
| `TRUSTED_PROXY`                                           | `cloudflare` or `none`: source of the form rate-limit IP    |
| `RETENTION_DAYS`                                          | delete registrations N days after the event (≤ 30)          |
| `ADMIN_PASSWORD`                                          | the back office's password, ≥ 12 characters, or its hash     |
| `DATABASE_PATH`                                           | the SQLite file; `/data/mens-circle.db` in the image        |
| `CANCEL_LINK_SECRET`                                      | ≥ 32 random characters; signs the cancel links              |
| `EMAIL_SMTP_HOST`, `_PORT`, `_USER`, `_PASS`, `_FROM`     | SMTP for every mail the site sends                          |
| `MAIL_ADMIN_ADDRESS`, `MAIL_CONTACT_ADDRESS`              | who hears of registrations; the address mails name          |
| `LISTMONK_URL`, `LISTMONK_API_USER`, `LISTMONK_API_TOKEN` | listmonk API (URL without `/api`), newsletter only          |
| `LISTMONK_LIST_IDS`                                       | numeric newsletter list IDs, comma-separated                |
| `PUBLIC_UMAMI_ID`, `PUBLIC_UMAMI_ENDPOINT`                | analytics; none unless both are set                         |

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
anything by hand in the container as `app` (`docker exec -u app`), so the database and
its WAL files keep one owner. The previous Astro image's database is taken over as it is.

- HSTS belongs at the edge: `Strict-Transport-Security: max-age=31536000; includeSubDomains`
  in Cloudflare or the Coolify proxy, once every subdomain serves HTTPS.

## Content

- Events, registrations, people, voices: `/admin` (works on a phone). A new evening is
  prefilled from the latest one and starts as a draft. An evening's page lists who is
  signed up (call, WhatsApp, mail, a private note), seats someone by hand, cancels or
  restores a seat, exports the list as CSV and sends a message to everyone on it. A full
  evening takes no public sign-ups (no waiting list). A submitted voice waits under
  "Stimmen" until it is published.
- Page content and section order: directly in `src/views/pages/`
- Section markup: `src/views/blocks/`; content arrives as explicit arguments at its page location
- Home, `/event` and event pages: server-rendered dates, seats and approved voices from the database
  (`src/services/content.rs`); no content hydration
- Route cache: in memory (`src/web/route_cache.rs`, path-keyed, 64 entries, 5 minutes),
  purged by every sign-up and every write in the back office
- Default `Cache-Control` and the CSRF origin check: `src/web/middleware.rs`, `src/web/cache_policy.rs`
- Participant mails: `src/mail/`, sent over SMTP (`src/services/mailer.rs`)
- Design rules: `CLAUDE.md` ("Design")
- Live seats: `/api/public/events/<slug>` (no address details, no participant data, `no-store` on errors)
- Legal pages: `src/views/pages/` (impressum, datenschutz)
- Site settings, navigation: `assets/data/site.json`, `assets/data/navigation.json`
- Newsletter: listmonk admin; its campaign template is in `listmonk-templates/`

import { DEFAULT_RETENTION_DAYS } from '@features/registrations/registration'
import { parseTrustedProxy } from '@server/ratelimit'

type Env = Record<string, string | undefined>

/** listmonk's numeric list ids; anything else (a UUID) is named in the log and skipped. */
const parseIntList = (raw: string): number[] =>
  raw.split(',').flatMap((part) => {
    const token = part.trim()

    if (!token) return []

    if (!/^\d+$/.test(token)) {
      // eslint-disable-next-line no-console
      console.warn(`[config] ignoring non-numeric listmonk list id "${token}" — expected the numeric ID, not a UUID`)

      return []
    }

    return [Number(token)]
  })

/**
 * The configuration an environment describes. Pure: tests pass their own `env`;
 * the app reads `process.env` once (`config` below).
 */
export function loadConfig(source: Env = process.env) {
  const env = (key: string, fallback = ''): string => {
    const v = source[key]

    return v && v.length > 0 ? v : fallback
  }

  const envInt = (key: string, fallback = 0) => Number.parseInt(env(key, String(fallback)), 10) || fallback

  return {
    APP_URL: env('APP_URL', env('PUBLIC_SITE_URL', 'https://mens-circle.de')).replace(/\/+$/, ''),
    /** Who hears of every new registration. */
    MAIL_ADMIN_ADDRESS: env('MAIL_ADMIN_ADDRESS', 'hallo@mens-circle.de'),
    CONTACT_EMAIL: env('MAIL_CONTACT_ADDRESS', 'hallo@mens-circle.de'),
    /** The SQLite file (server/db/client.ts); read at start, so one build runs anywhere. */
    DATABASE_PATH: env('DATABASE_PATH', './data/mens-circle.db'),
    /**
     * The back office's one password (server/auth.ts): plain text of at least 12
     * characters, or a hash from `bun -e 'console.log(await Bun.password.hash("…"))'`.
     * No fallback: without it nobody can sign in.
     */
    ADMIN_PASSWORD: env('ADMIN_PASSWORD', ''),
    /** Days after an event until its registrations are deleted (scheduler.ts); at most what /datenschutz names. */
    RETENTION_DAYS: Math.min(DEFAULT_RETENTION_DAYS, Math.max(1, envInt('RETENTION_DAYS', DEFAULT_RETENTION_DAYS))),
    /** `cloudflare` or `none` (default): whose header names the visitor's IP (ratelimit.ts). */
    TRUSTED_PROXY: parseTrustedProxy(env('TRUSTED_PROXY', 'none')),
    /**
     * Signs the cancel links in participant mails (`cancelUrlFor` in features/registrations/server.ts). No fallback, never
     * a literal default: this repo is public, so a literal here is a published secret.
     */
    CANCEL_LINK_SECRET: env('CANCEL_LINK_SECRET', ''),
    LISTMONK_URL: env('LISTMONK_URL', '').replace(/\/+$/, ''),
    LISTMONK_API_USER: env('LISTMONK_API_USER', ''),
    LISTMONK_API_TOKEN: env('LISTMONK_API_TOKEN', ''),
    LISTMONK_LIST_IDS: parseIntList(env('LISTMONK_LIST_IDS', '')),
    /** The transactional template every mail of the site goes through (`listmonk-templates/tx-site-mail.html`, server/mailer.ts). */
    LISTMONK_TX_TEMPLATE_ID: envInt('LISTMONK_TX_TEMPLATE_ID', 0),
    /** Umami, self-hosted: on only when both are set, and only in production (`analytics()`). */
    UMAMI_ID: env('PUBLIC_UMAMI_ID', ''),
    UMAMI_ENDPOINT: env('PUBLIC_UMAMI_ENDPOINT', ''),
    PRODUCTION: env('NODE_ENV', '') === 'production',
  }
}

export type Config = ReturnType<typeof loadConfig>

/** The app's configuration, from `process.env`; fields may be reassigned in tests. */
export const config: Config = loadConfig()

const listmonkApiConfigured = (): boolean => config.LISTMONK_URL.length > 0 && config.LISTMONK_API_USER.length > 0 && config.LISTMONK_API_TOKEN.length > 0

/** The site's mails leave through listmonk's transactional API; without its template nothing is sent. */
export const mailConfigured = (): boolean => listmonkApiConfigured() && config.LISTMONK_TX_TEMPLATE_ID > 0

/** Cancel links are signed only with a secret of at least 32 characters; without one the mails say "write to us". */
export const cancelLinksConfigured = (): boolean => config.CANCEL_LINK_SECRET.length >= 32

export const listmonkConfigured = (): boolean => listmonkApiConfigured() && config.LISTMONK_LIST_IDS.length > 0

/** Umami's origin and site id when analytics is on: both values set, in production (a fork or staging run without them sends nothing anywhere). */
export const analytics = (): { origin: string; websiteId: string } | null =>
  config.PRODUCTION && config.UMAMI_ID && URL.canParse(config.UMAMI_ENDPOINT)
    ? { origin: new URL(config.UMAMI_ENDPOINT).origin, websiteId: config.UMAMI_ID }
    : null

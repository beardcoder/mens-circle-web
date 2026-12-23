import { DEFAULT_RETENTION_DAYS } from '@lib/registration'
import { parseTrustedProxy } from '@server/ratelimit'

type Env = Record<string, string | undefined>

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

export function loadConfig(source: Env = process.env) {
  const env = (key: string, fallback = ''): string => {
    const v = source[key]

    return v && v.length > 0 ? v : fallback
  }

  const envInt = (key: string, fallback = 0) => Number.parseInt(env(key, String(fallback)), 10) || fallback

  return {
    APP_URL: env('APP_URL', env('PUBLIC_SITE_URL', 'https://mens-circle.de')).replace(/\/+$/, ''),
    MAIL_ADMIN_ADDRESS: env('MAIL_ADMIN_ADDRESS', 'hallo@mens-circle.de'),
    DATABASE_PATH: env('DATABASE_PATH', './data/mens-circle.db'),
    ADMIN_PASSWORD: env('ADMIN_PASSWORD', ''),
    RETENTION_DAYS: Math.min(DEFAULT_RETENTION_DAYS, Math.max(1, envInt('RETENTION_DAYS', DEFAULT_RETENTION_DAYS))),
    TRUSTED_PROXY: parseTrustedProxy(env('TRUSTED_PROXY', 'none')),
    CANCEL_LINK_SECRET: env('CANCEL_LINK_SECRET', ''),
    LISTMONK_URL: env('LISTMONK_URL', '').replace(/\/+$/, ''),
    LISTMONK_API_USER: env('LISTMONK_API_USER', ''),
    LISTMONK_API_TOKEN: env('LISTMONK_API_TOKEN', ''),
    LISTMONK_LIST_IDS: parseIntList(env('LISTMONK_LIST_IDS', '')),
    LISTMONK_TX_TEMPLATE_ID: envInt('LISTMONK_TX_TEMPLATE_ID', 0),
    UMAMI_ID: env('PUBLIC_UMAMI_ID', ''),
    UMAMI_ENDPOINT: env('PUBLIC_UMAMI_ENDPOINT', ''),
    PRODUCTION: env('NODE_ENV', '') === 'production',
  }
}

export type Config = ReturnType<typeof loadConfig>

export const config: Config = loadConfig()

const listmonkApiConfigured = (): boolean => config.LISTMONK_URL.length > 0 && config.LISTMONK_API_USER.length > 0 && config.LISTMONK_API_TOKEN.length > 0

export const mailConfigured = (): boolean => listmonkApiConfigured() && config.LISTMONK_TX_TEMPLATE_ID > 0

export const cancelLinksConfigured = (): boolean => config.CANCEL_LINK_SECRET.length >= 32

export const listmonkConfigured = (): boolean => listmonkApiConfigured() && config.LISTMONK_LIST_IDS.length > 0

export const analytics = (): { origin: string; websiteId: string } | null =>
  config.PRODUCTION && config.UMAMI_ID && URL.canParse(config.UMAMI_ENDPOINT)
    ? { origin: new URL(config.UMAMI_ENDPOINT).origin, websiteId: config.UMAMI_ID }
    : null

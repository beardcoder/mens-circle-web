/**
 * Whose address a rate limit counts (hono-rate-limiter in actions/guards.ts).
 * `cloudflare`: trust `CF-Connecting-IP`, which Cloudflare sets and overwrites (only
 * true while the origin is reachable through Cloudflare alone). `none`: the socket's
 * peer address. `X-Forwarded-For` is never read: its first entry is whatever the
 * client sent.
 */
import { getConnInfo } from '@hono/bun'
import type { Context } from 'hono'

export type TrustedProxy = 'cloudflare' | 'none'

export const parseTrustedProxy = (value: string): TrustedProxy => (value === 'cloudflare' ? 'cloudflare' : 'none')

/** The address a rate limit is keyed by; `unknown` where the runtime names none (Vite's dev server, tests). */
export const clientIp = (c: Context, trust: TrustedProxy): string => {
  if (trust === 'cloudflare') {
    const cf = c.req.header('cf-connecting-ip')?.trim()

    if (cf) return cf
  }

  try {
    return getConnInfo(c).remote.address || 'unknown'
  } catch {
    return 'unknown'
  }
}

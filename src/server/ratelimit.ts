import { getConnInfo } from '@hono/bun'
import type { Context } from 'hono'

export type TrustedProxy = 'cloudflare' | 'none'

export const parseTrustedProxy = (value: string): TrustedProxy => (value === 'cloudflare' ? 'cloudflare' : 'none')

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

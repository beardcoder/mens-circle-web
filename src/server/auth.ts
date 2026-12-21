/**
 * The back office's password (`ADMIN_PASSWORD`, plain or a `Bun.password` hash), as
 * Hono's basic auth asks it (src/routes/admin/index.tsx). The user name is not checked.
 */
import { timingSafeEqual } from 'hono/utils/buffer'

import { config } from '@server/config'

const MIN_LENGTH = 12

/** The back office opens only with a password of at least 12 characters; there is no default. */
export const adminConfigured = (): boolean => config.ADMIN_PASSWORD.length >= MIN_LENGTH

export const passwordMatches = async (candidate: string): Promise<boolean> => {
  if (!adminConfigured() || !candidate) return false

  if (config.ADMIN_PASSWORD.startsWith('$')) return Bun.password.verify(candidate, config.ADMIN_PASSWORD).catch(() => false)

  return timingSafeEqual(candidate, config.ADMIN_PASSWORD)
}

/**
 * The back office's sign-in: one password (`ADMIN_PASSWORD`, plain or a
 * `Bun.password` hash) and a session cookie. The cookie holds a random token; the
 * database keeps only its hash, so a copy of the database signs nobody in.
 */
import { createHash, timingSafeEqual } from 'node:crypto'

import type { AstroCookies } from 'astro'

import { config } from './config'
import { sessionStore } from './stores'

const COOKIE = 'mk_session'
const DAYS = 30
const MIN_LENGTH = 12

const sha256 = (value: string): Buffer => createHash('sha256').update(value).digest()

/** Signing in needs a password of at least 12 characters; there is no default. */
export const adminConfigured = (): boolean => config.ADMIN_PASSWORD.length >= MIN_LENGTH

export const passwordMatches = async (candidate: string): Promise<boolean> => {
  if (!adminConfigured() || !candidate) return false

  if (config.ADMIN_PASSWORD.startsWith('$')) return Bun.password.verify(candidate, config.ADMIN_PASSWORD).catch(() => false)

  // Compared as digests: equal length, constant time.
  return timingSafeEqual(sha256(candidate), sha256(config.ADMIN_PASSWORD))
}

/** Where to go after signing in: only paths inside the back office, so the sign-in never sends anyone elsewhere. */
export const safeTarget = (value: string | null | undefined): string =>
  value && /^\/admin(\/[\w\-./]*)?$/.test(value) && !value.includes('//') ? value : '/admin'

export const signIn = (cookies: AstroCookies, secure: boolean): void => {
  const token = crypto.randomUUID() + crypto.randomUUID()

  sessionStore.insert(sha256(token).toString('hex'), new Date(Date.now() + DAYS * 86_400_000).toISOString())
  cookies.set(COOKIE, token, { path: '/admin', httpOnly: true, sameSite: 'lax', secure, maxAge: DAYS * 86_400 })
}

export const signedIn = (cookies: AstroCookies): boolean => {
  const token = cookies.get(COOKIE)?.value

  return !!token && adminConfigured() && sessionStore.exists(sha256(token).toString('hex'))
}

export const signOut = (cookies: AstroCookies): void => {
  const token = cookies.get(COOKIE)?.value

  if (token) sessionStore.remove(sha256(token).toString('hex'))

  cookies.delete(COOKIE, { path: '/admin' })
}

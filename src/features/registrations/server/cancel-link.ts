/**
 * The signed link in every participant mail that lets them cancel their own
 * registration: an HMAC token (`<base64url JSON>.<base64url HMAC>`, keyed with
 * `CANCEL_LINK_SECRET`), bound to one registration and a purpose, valid until the end
 * of the event's day. Without a secret of ≥ 32 characters nothing is signed or trusted.
 */
import { addDays, eventDay } from '@lib/time'
import { config } from '@server/config'

const PURPOSE = 'cancel'
/** Grace after the event day ends (Berlin is at most two hours ahead of UTC). */
const GRACE_MS = 2 * 3_600_000

const encoder = new TextEncoder()
const base64url = (bytes: Uint8Array): string => Buffer.from(bytes).toString('base64url')
const fromBase64url = (s: string): Uint8Array<ArrayBuffer> => Uint8Array.from(Buffer.from(s, 'base64url'))

const secretConfigured = (): boolean => config.CANCEL_LINK_SECRET.length >= 32

let key: Promise<CryptoKey> | null = null
const hmacKey = () =>
  (key ??= crypto.subtle.importKey('raw', encoder.encode(config.CANCEL_LINK_SECRET), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign', 'verify']))

/** The link's expiry: the end of the event's calendar day. */
const expiresAt = (eventDate: string): number => {
  const day = eventDay(eventDate)

  return day ? Date.parse(`${addDays(day, 1)}T00:00:00Z`) + GRACE_MS : 0
}

/** A token for one registration, or null once the evening is over or without a secret (the mails then say "write to us"). */
const signCancelToken = async (registrationId: string, eventDate: string): Promise<string | null> => {
  const exp = expiresAt(eventDate)

  if (!secretConfigured() || exp <= Date.now()) return null

  const payload = base64url(encoder.encode(JSON.stringify({ p: PURPOSE, r: registrationId, exp })))
  const sig = await crypto.subtle.sign('HMAC', await hmacKey(), encoder.encode(payload))

  return `${payload}.${base64url(new Uint8Array(sig))}`
}

/** The registration id a valid, unexpired cancel token names, else null. `subtle.verify` compares in constant time. */
export const readCancelToken = async (token: string | null | undefined): Promise<string | null> => {
  const [payload, sig] = token?.split('.') ?? []

  if (!secretConfigured() || !payload || !sig) return null

  try {
    if (!(await crypto.subtle.verify('HMAC', await hmacKey(), fromBase64url(sig), encoder.encode(payload)))) return null

    const data = JSON.parse(new TextDecoder().decode(fromBase64url(payload))) as { p?: unknown; r?: unknown; exp?: unknown }

    return data.p === PURPOSE && typeof data.r === 'string' && typeof data.exp === 'number' && data.exp > Date.now() ? data.r : null
  } catch {
    return null
  }
}

/** The absolute URL of the cancel page for one registration, or '' when no link can be signed. */
export const cancelUrlFor = async (registrationId: string, eventDate: string): Promise<string> => {
  const token = await signCancelToken(registrationId, eventDate)

  return token ? `${config.APP_URL}/anmeldung/absagen?token=${encodeURIComponent(token)}` : ''
}

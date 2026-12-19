/** The request's cookies, and the ones a response sets (`Set-Cookie`), with the slice of the API the session uses. */
export interface CookieOptions {
  path?: string
  httpOnly?: boolean
  sameSite?: 'lax' | 'strict' | 'none'
  secure?: boolean
  /** Seconds. */
  maxAge?: number
}

const SAME_SITE = { lax: 'Lax', strict: 'Strict', none: 'None' } as const

const serialize = (name: string, value: string, options: CookieOptions): string =>
  [
    `${name}=${encodeURIComponent(value)}`,
    options.path && `Path=${options.path}`,
    options.maxAge !== undefined && `Max-Age=${options.maxAge}`,
    options.maxAge === 0 && 'Expires=Thu, 01 Jan 1970 00:00:00 GMT',
    options.httpOnly && 'HttpOnly',
    options.secure && 'Secure',
    options.sameSite && `SameSite=${SAME_SITE[options.sameSite]}`,
  ]
    .filter(Boolean)
    .join('; ')

const parse = (header: string | null): Map<string, string> => {
  const values = new Map<string, string>()

  for (const part of (header ?? '').split(';')) {
    const at = part.indexOf('=')

    if (at < 1) continue

    const name = part.slice(0, at).trim()

    if (values.has(name)) continue

    try {
      values.set(name, decodeURIComponent(part.slice(at + 1).trim()))
    } catch {
      // A malformed value is no cookie.
    }
  }

  return values
}

export class Cookies {
  readonly #incoming: Map<string, string>
  readonly #outgoing = new Map<string, string>()

  constructor(header: string | null) {
    this.#incoming = parse(header)
  }

  get(name: string): { value: string } | undefined {
    const value = this.#incoming.get(name)

    return value === undefined ? undefined : { value }
  }

  set(name: string, value: string, options: CookieOptions = {}): void {
    this.#outgoing.set(name, serialize(name, value, options))
  }

  delete(name: string, options: Omit<CookieOptions, 'maxAge'> = {}): void {
    this.#outgoing.set(name, serialize(name, '', { ...options, maxAge: 0 }))
  }

  /** The `Set-Cookie` values of the response. */
  get headers(): string[] {
    return [...this.#outgoing.values()]
  }
}

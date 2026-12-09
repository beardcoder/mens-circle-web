/**
 * What the back office's pages share: where it starts, the note above a page after a
 * write (`?ok=`) or a refused action (set by the middleware as `locals.note`, shown by
 * `AdminLayout`), and a refused form read back into its fields. Who may reach it is
 * checked by the middleware (`signedIn`) and by `host()` in `actions/guards.ts`; the
 * form rules themselves are in `features/<type>/validation.ts`.
 */
import { isInputError } from 'astro:actions'

const BACK_OFFICE = /^\/admin(?:\/|$)/

export const LOGIN_PATH = '/admin/login'

export const inBackOffice = (pathname: string): boolean => BACK_OFFICE.test(pathname)

/** The note a page shows after a redirect (`?ok=<code>`). */
const NOTES: Record<string, string> = {
  created: 'Der Termin ist angelegt.',
  saved: 'Gespeichert.',
  published: 'Der Termin ist jetzt öffentlich.',
  'published-voice': 'Die Stimme steht jetzt auf der Website.',
  unpublished: 'Der Termin ist wieder ein Entwurf und öffentlich nicht mehr zu sehen.',
  deleted: 'Gelöscht.',
  seated: 'Der Platz ist vergeben.',
  cancelled: 'Abgesagt. Der Platz ist wieder frei.',
  restored: 'Wieder angemeldet.',
  resent: 'Die Bestätigung ist noch einmal rausgegangen.',
}

/** What a failed action says above the page when its fields carry the details. */
export const CHECK_FIELDS = 'Bitte prüfe die markierten Angaben.'

/** The note a redirect asked for (`?ok=<code>`, `sent-<n>` for a message), if any. */
export const noteFor = (code: string): App.Locals['note'] => {
  const sent = /^sent-(\d+)$/.exec(code)

  if (sent) {
    return {
      text: sent[1] === '1' ? 'Die Nachricht ist an eine Person rausgegangen.' : `Die Nachricht ist an ${sent[1]} Personen rausgegangen.`,
      tone: 'success',
    }
  }

  return NOTES[code] ? { text: NOTES[code], tone: 'success' } : undefined
}

/** The first message per field of a refused action's input (`error.fields`). */
export const firstErrors = (fields: Record<string, string[] | undefined>): Record<string, string> =>
  Object.fromEntries(Object.entries(fields).flatMap(([name, messages]) => (messages?.[0] ? [[name, messages[0]]] : [])))

/** A form as typed, to fill it in again. */
export const typedValues = (form: FormData): Record<string, string> =>
  Object.fromEntries([...form.entries()].flatMap(([name, value]) => (typeof value === 'string' ? [[name, value]] : [])))

/**
 * A back-office form after its action: on a refusal (the only way a POST renders a
 * page; a write that went through redirects) the values as typed and the first
 * message per field, else `stored` and no errors.
 */
export const formState = async (
  request: Request,
  refused: Error | undefined,
  stored: () => Record<string, string>,
): Promise<{ values: Record<string, string>; errors: Record<string, string> }> => ({
  values: refused ? typedValues(await request.formData()) : stored(),
  errors: isInputError(refused) ? firstErrors(refused.fields) : {},
})

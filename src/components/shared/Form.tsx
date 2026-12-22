/**
 * The forms of the site and the back office, a client component family (used inside
 * islands). `<Form>` sends itself by fetch to its POST handler (`action`) and shows the
 * JSON answer: `{ to }` goes there (the back office's next page, with its note);
 * `{ message }` shows in the form's line (`<FormStatus>`) and empties the form;
 * `{ error, fields }` puts each field's message under the field (`<FieldError>`, in
 * `<Field>` and `<PrivacyConsent>`), marks the control (`aria-invalid`), says what to
 * fix in the line and keeps what was typed. A back-office form without a line of its
 * own (`note`) answers in the page's note line (`<PageNote>`). `<Submit>` is the
 * button: while the form is sent it says so and cannot be pressed twice.
 */
import { createContext, type PropsWithChildren, useContext, useEffect, useRef, useState } from 'hono/jsx'
import { cx, fieldError, formStatus } from '@lib/ui'

import { inBrowser } from '@components/shared/island'

export type Said = { tone: 'success' | 'error'; text: string } | null

interface FormState {
  /** Prefixes the form's line and its error lines (`<id>-status`, `<id>-<field>-error`). */
  id: string
  /** Field name → message; empty means valid. */
  errors: Record<string, string>
  busy: boolean
  said: Said
}

const FormContext = createContext<FormState>({ id: '', errors: {}, busy: false, said: null })

const FAILED = 'Das Senden hat nicht geklappt. Versuch es noch einmal.'
const CHECK = 'Bitte prüfe die markierten Angaben.'

/** The page's note line listens here (PageNote); a form with `note` speaks to it. */
const noteListeners = new Set<(said: Said) => void>()

export const listenToNotes = (listener: (said: Said) => void): (() => void) => {
  noteListeners.add(listener)

  return () => noteListeners.delete(listener)
}

type Outcome = { to: string } | { message: string } | { error: string; fields: Record<string, string> }

const isRecord = (value: unknown): value is Record<string, string> => typeof value === 'object' && value !== null && !Array.isArray(value)

/**
 * Posts the form to its handler. A failed request (offline, timeout) or an answer that
 * is not JSON reads as a failure that never leaks an internal error.
 */
async function send(action: string, body: FormData): Promise<Outcome> {
  try {
    const response = await fetch(action, { method: 'POST', body, headers: { Accept: 'application/json' } })
    const answer = (await response.json()) as Record<string, unknown>

    if (response.ok && typeof answer.to === 'string') return { to: answer.to }

    if (response.ok && typeof answer.message === 'string') return { message: answer.message }

    return {
      error: typeof answer.error === 'string' && answer.error ? answer.error : FAILED,
      fields: isRecord(answer.fields) ? answer.fields : {},
    }
  } catch {
    return { error: FAILED, fields: {} }
  }
}

/** Programmatic Umami events; analytics must never break a form. */
function track(name: string, data: Record<string, string>): void {
  try {
    window.umami?.track(name, data)
  } catch {
    // Ignored.
  }
}

/** Marks the controls the answer refused and returns the topmost (DOM order, not schema order). */
function mark(form: HTMLFormElement, errors: Record<string, string>): HTMLElement | null {
  let first: HTMLElement | null = null

  for (const control of form.querySelectorAll<HTMLElement>('[name]')) {
    if (errors[control.getAttribute('name') ?? '']) {
      control.setAttribute('aria-invalid', 'true')
      first ??= control
    } else {
      control.removeAttribute('aria-invalid')
    }
  }

  return first
}

interface Props extends PropsWithChildren {
  /** The POST handler. */
  action: string
  /** What the form is (`data-form`), where the checks find it. */
  name?: string
  id?: string
  /** Answer in the page's note line: a back-office form without a line of its own. */
  note?: boolean
  /** The Umami events' name (`<track>-submit`, `-success`, `-error`) and data. */
  track?: string
  context?: Record<string, string>
  /** After a `{ message }`, once the form is empty again. */
  onSuccess?: (message: string) => void
  class?: string
}

export default function Form({ action, name, id = '', note = false, track: event = 'form', context = {}, onSuccess, class: className, children }: Props) {
  const form = useRef<HTMLFormElement>(null)
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [busy, setBusy] = useState(false)
  const [said, setSaid] = useState<Said>(null)
  /** The refusal waiting for its fields to be marked. */
  const refusal = useRef<string | null>(null)

  const say = (next: Said): void => {
    if (note) noteListeners.forEach((listener) => listener(next))
    else setSaid(next)
  }

  // Once the controls are marked: what to fix, and the topmost refused field in view.
  useEffect(() => {
    const first = form.current && mark(form.current, errors)
    const error = refusal.current

    if (error === null) return

    refusal.current = null
    const message = (first && errors[first.getAttribute('name') ?? '']) || error

    say({ tone: 'error', text: first ? CHECK : message })
    track(`${event}-error`, { ...context, error: message })
    first?.focus({ preventScroll: true })
    // Smooth, or at once under reduced motion: the page's `scroll-behavior` (theme.css) decides.
    first?.scrollIntoView({ block: 'center' })
  }, [errors])

  const submit = async (submitted: Event): Promise<void> => {
    submitted.preventDefault()
    const target = submitted.currentTarget as HTMLFormElement
    const body = new FormData(target)

    track(`${event}-submit`, context)
    say(null)
    setBusy(true)
    const outcome = await send(action, body)

    setBusy(false)

    if ('to' in outcome) return location.assign(outcome.to)

    if ('message' in outcome) {
      target.reset()
      setErrors({})
      say({ tone: 'success', text: outcome.message })
      track(`${event}-success`, context)
      onSuccess?.(outcome.message)

      return
    }

    refusal.current = outcome.error
    setErrors(outcome.fields)
  }

  // A field's message clears as soon as it is being corrected.
  const correct = (input: Event): void => {
    const field = (input.target as HTMLInputElement).name

    if (errors[field]) setErrors({ ...errors, [field]: '' })
  }

  return (
    <FormContext.Provider value={{ id, errors, busy, said }}>
      {/* `novalidate` only with the script: without it the browser's own checks stay. */}
      <form
        ref={form}
        id={id || undefined}
        method="post"
        action={action}
        data-form={name}
        novalidate={inBrowser}
        onSubmit={submit}
        onInput={correct}
        class={className}
      >
        {children}
      </form>
    </FormContext.Provider>
  )
}

/** The form's own line under its button: what the handler answered, in words, with a mark. Empty and hidden until then. */
export function FormStatus({ class: className }: { class?: string }) {
  const { id, said } = useContext(FormContext)

  return (
    <p id={`${id}-status`} data-form-status aria-live="polite" hidden={!said} data-tone={said?.tone} class={cx(formStatus, className)}>
      {said?.text}
    </p>
  )
}

/** A field's message (`<form id>-<name>-error`), where `aria-describedby` points; empty and hidden while the field is fine. */
export function FieldError({ name }: { name: string }) {
  const { id, errors } = useContext(FormContext)
  const message = errors[name] ?? ''

  return (
    <span id={`${id}-${name}-error`} class={fieldError} hidden={!message}>
      {message}
    </span>
  )
}

/** The form's button: only its words change while the form is sent, and it cannot be pressed twice. */
export function Submit({ class: className, disabled = false, children }: PropsWithChildren<{ class: string; disabled?: boolean }>) {
  const { busy } = useContext(FormContext)

  return (
    <button type="submit" disabled={busy || disabled} aria-busy={busy ? 'true' : undefined} class={className}>
      {busy ? 'Wird gesendet …' : children}
    </button>
  )
}

/** The form's id, for the ids of its controls and their `aria-describedby`. */
export const useFormId = (): string => useContext(FormContext).id

/** A control's id, name and error line in the form `form`: the id `<Field>` labels, the line `<FieldError>` fills. */
export const fieldControl = (form: string, name: string) => ({ id: `${form}-${name}`, name, 'aria-describedby': `${form}-${name}-error` })

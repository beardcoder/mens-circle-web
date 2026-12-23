import { createContext, type PropsWithChildren, useContext, useEffect, useRef, useState } from 'hono/jsx'
import { cx, fieldError, formStatus } from '@lib/ui'

import { inBrowser } from '@components/shared/island'

export type Said = { tone: 'success' | 'error'; text: string } | null

interface FormState {
  id: string
  errors: Record<string, string>
  busy: boolean
  said: Said
}

const FormContext = createContext<FormState>({ id: '', errors: {}, busy: false, said: null })

const FAILED = 'Das Senden hat nicht geklappt. Versuch es noch einmal.'
const CHECK = 'Bitte prüfe die markierten Angaben.'

const noteListeners = new Set<(said: Said) => void>()

export const listenToNotes = (listener: (said: Said) => void): (() => void) => {
  noteListeners.add(listener)

  return () => noteListeners.delete(listener)
}

type Outcome = { to: string } | { message: string } | { error: string; fields: Record<string, string> }

const isRecord = (value: unknown): value is Record<string, string> => typeof value === 'object' && value !== null && !Array.isArray(value)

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

function track(name: string, data: Record<string, string>): void {
  try {
    window.umami?.track(name, data)
  } catch {}
}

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
  action: string
  name?: string
  id?: string
  note?: boolean
  track?: string
  context?: Record<string, string>
  onSuccess?: (message: string) => void
  class?: string
}

export default function Form({ action, name, id = '', note = false, track: event = 'form', context = {}, onSuccess, class: className, children }: Props) {
  const form = useRef<HTMLFormElement>(null)
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [busy, setBusy] = useState(false)
  const [said, setSaid] = useState<Said>(null)
  const refusal = useRef<string | null>(null)

  const say = (next: Said): void => {
    if (note) noteListeners.forEach((listener) => listener(next))
    else setSaid(next)
  }

  useEffect(() => {
    const first = form.current && mark(form.current, errors)
    const error = refusal.current

    if (error === null) return

    refusal.current = null
    const message = (first && errors[first.getAttribute('name') ?? '']) || error

    say({ tone: 'error', text: first ? CHECK : message })
    track(`${event}-error`, { ...context, error: message })
    first?.focus({ preventScroll: true })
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

  const correct = (input: Event): void => {
    const field = (input.target as HTMLInputElement).name

    if (errors[field]) setErrors({ ...errors, [field]: '' })
  }

  return (
    <FormContext.Provider value={{ id, errors, busy, said }}>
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

export function FormStatus({ class: className }: { class?: string }) {
  const { id, said } = useContext(FormContext)

  return (
    <p id={`${id}-status`} data-form-status aria-live="polite" hidden={!said} data-tone={said?.tone} class={cx(formStatus, className)}>
      {said?.text}
    </p>
  )
}

export function FieldError({ name }: { name: string }) {
  const { id, errors } = useContext(FormContext)
  const message = errors[name] ?? ''

  return (
    <span id={`${id}-${name}-error`} class={fieldError} hidden={!message}>
      {message}
    </span>
  )
}

export function Submit({ class: className, disabled = false, children }: PropsWithChildren<{ class: string; disabled?: boolean }>) {
  const { busy } = useContext(FormContext)

  return (
    <button type="submit" disabled={busy || disabled} aria-busy={busy ? 'true' : undefined} class={className}>
      {busy ? 'Wird gesendet …' : children}
    </button>
  )
}

export const useFormId = (): string => useContext(FormContext).id

export const fieldControl = (form: string, name: string) => ({ id: `${form}-${name}`, name, 'aria-describedby': `${form}-${name}-error` })

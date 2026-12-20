/**
 * Sends every form of the site and the back office (`form[data-form]`) by fetch to its
 * POST handler (`action`) and shows the JSON answer. `{ to }` goes there (the back
 * office's next page, with its note); `{ message }` stays at the form, under its
 * button (`<form id>-status`); `{ error, fields }` puts a field's message under the
 * field (`<form id>-<name>-error`) and the refusal under the button, or in the page's
 * note (`[data-form-note]`) for a form without a line of its own. Entries survive an
 * error. `data-on-success="replace"` hides `[data-hide-on-success]` after success
 * instead of clearing the form.
 */

type Outcome =
  { to: string; fields: Record<string, string> } | { message: string; fields: Record<string, string> } | { error: string; fields: Record<string, string> }

/** What a write answers. */
interface Answer {
  to?: unknown
  message?: unknown
  error?: unknown
  fields?: unknown
}

const FAILED = 'Das Senden hat nicht geklappt. Versuch es noch einmal.'

const isRecord = (value: unknown): value is Record<string, string> => typeof value === 'object' && value !== null && !Array.isArray(value)

/**
 * Posts the form to its handler: `{ to }` or `{ message }` with 200 on success,
 * `{ error, fields }` (the first message per field) otherwise. A failed request
 * (offline, timeout) or an answer that is not JSON reads as a failure that never leaks
 * an internal error.
 */
async function send(form: HTMLFormElement, body: FormData): Promise<Outcome> {
  try {
    const response = await fetch(form.action, { method: 'POST', body, headers: { Accept: 'application/json' } })
    const answer = (await response.json()) as Answer

    if (response.ok && typeof answer.to === 'string') return { to: answer.to, fields: {} }

    if (response.ok && typeof answer.message === 'string') return { message: answer.message, fields: {} }

    return {
      error: typeof answer.error === 'string' && answer.error ? answer.error : FAILED,
      fields: isRecord(answer.fields) ? answer.fields : {},
    }
  } catch {
    return { error: FAILED, fields: {} }
  }
}

/** Programmatic Umami events; analytics must never break a form. */
function trackEvent(eventName: string, eventData?: Record<string, string>): void {
  try {
    window.umami?.track(eventName, eventData)
  } catch {
    // Ignored.
  }
}

function enhance(form: HTMLFormElement): void {
  // Taken over only now, not in the markup: before this runs, a static
  // `novalidate` would let an empty submit through without the browser's checks.
  form.noValidate = true

  const submit = form.querySelector<HTMLButtonElement>('button[type="submit"]')
  // Only the words change while sending; the button's seat and arrow stay.
  const submitLabel = submit?.querySelector<HTMLElement>('[data-label]') ?? submit
  const idleLabel = submitLabel?.textContent ?? ''
  const track = form.dataset.track ?? 'form'
  const context = JSON.parse(form.dataset.trackContext || '{}') as Record<string, string>

  // The attribute, not `form.id`: a control named `id` shadows that property.
  const id = form.getAttribute('id') ?? ''
  const status = (id && document.getElementById(`${id}-status`)) || document.querySelector<HTMLElement>('[data-form-note]')

  /** The form's own line: what happened, or nothing. */
  const say = (tone: 'success' | 'error' | null, message = ''): void => {
    if (!status) return

    status.textContent = message
    status.hidden = tone === null

    if (tone) status.dataset.tone = tone
    else delete status.dataset.tone
  }

  /** Field name → message; empty means valid. */
  let errors: Record<string, string> = {}

  const render = (): void => {
    for (const control of form.querySelectorAll<HTMLInputElement>('[name]')) {
      const message = errors[control.name] ?? ''
      const slot = id ? document.getElementById(`${id}-${control.name}-error`) : null

      if (slot) {
        slot.textContent = message
        slot.hidden = !message
      }

      if (message) control.setAttribute('aria-invalid', 'true')
      else control.removeAttribute('aria-invalid')
    }
  }

  // A field's message clears as soon as it is being corrected.
  form.addEventListener('input', (event) => {
    const { name } = event.target as HTMLInputElement

    if (!errors[name]) return

    errors = { ...errors, [name]: '' }
    render()
  })

  const setBusy = (busy: boolean): void => {
    for (const control of form.elements) (control as HTMLInputElement).disabled = busy

    if (submitLabel) submitLabel.textContent = busy ? 'Wird gesendet …' : idleLabel
  }

  const succeed = (message: string): void => {
    say('success', message)
    trackEvent(`${track}-success`, context)
    // For what a page wants to do with a success of its own (the seat ring's chair).
    form.dispatchEvent(new CustomEvent('form:success', { bubbles: true, detail: { message } }))

    if (form.dataset.onSuccess === 'replace') {
      for (const part of form.querySelectorAll<HTMLElement>('[data-hide-on-success]')) part.hidden = true
    } else {
      form.reset()
    }
  }

  const refuse = (error: string): void => {
    // DOM order, not schema order: the topmost problem, not the first rule checked.
    const first = form.querySelector<HTMLElement>('[aria-invalid="true"]')
    const message = (first && errors[first.getAttribute('name') ?? '']) || error

    say('error', first ? 'Bitte prüfe die markierten Angaben.' : message)
    trackEvent(`${track}-error`, { ...context, error: message })
    first?.focus({ preventScroll: true })
    first?.scrollIntoView({
      block: 'center',
      behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth',
    })
  }

  form.addEventListener('submit', async (event) => {
    event.preventDefault()
    trackEvent(`${track}-submit`, context)

    // Read before disabling: disabled controls are left out of FormData.
    const body = new FormData(form)

    say(null)
    setBusy(true)
    const outcome = await send(form, body)

    setBusy(false)
    errors = outcome.fields
    render()

    if ('to' in outcome) location.assign(outcome.to)
    else if ('message' in outcome) succeed(outcome.message)
    else refuse(outcome.error)
  })
}

/** Sends every `form[data-form]` on the page by fetch. */
export function enhanceForms(): void {
  for (const form of document.querySelectorAll<HTMLFormElement>('form[data-form]')) enhance(form)
}

import { formAction } from '@lib/form-action'
import { cx } from '@lib/jsx'
import { control } from '@lib/ui'

import Field from '@components/shared/Field'
import FormStatus from '@components/site/forms/FormStatus'
import Honeypot from '@components/site/forms/Honeypot'
import PrivacyConsent from '@components/site/forms/PrivacyConsent'
import Button from '@components/site/ui/Button'

/**
 * "Teile deine Erfahrung" — stored unpublished for moderation. Required fields carry `required`; the rest say "(optional)".
 * Without JavaScript the page answers the POST itself (`result`, `values`); with it,
 * `TestimonialForm.client.ts` sends the same form and answers in place.
 */
interface Props {
  /** The action's answer when the form was posted without JavaScript. */
  result?: { message: string } | { error: string; fields: Record<string, string> } | null
  /** What was typed, kept after an error. */
  values?: Record<string, string>
  class?: string
}

type Result = NonNullable<Props['result']>

/** What the form's own line says after a refusal: point at the fields when one is marked. */
const refusal = (result: Result | null): string => {
  if (!result || !('error' in result)) return ''

  return Object.values(result.fields).some(Boolean) ? 'Bitte prüfe die markierten Angaben.' : result.error
}

export default function TestimonialForm({ result = null, values = {}, class: className }: Props) {
  const errors = result && 'fields' in result ? result.fields : {}
  const message = result && 'message' in result ? result.message : undefined
  // Typed entries survive a refusal; a success starts the form afresh.
  const typed = message === undefined ? values : {}
  const quote = typed.quote ?? ''
  const invalid = (name: string) => (errors[name] ? ('true' as const) : undefined)

  return (
    <form
      id="testimonial"
      method="post"
      action={formAction('testimonial.submit')}
      data-form="testimonial"
      data-track="testimonial"
      data-track-context="{}"
      class={cx('grid gap-6', className)}
    >
      <Honeypot />

      <Field for="quote" label="Deine Erfahrung" errorId="testimonial-quote-error" error={errors.quote}>
        <textarea
          id="quote"
          name="quote"
          rows="6"
          placeholder="Was möchtest du über den Abend erzählen?"
          required
          minlength="10"
          maxlength="1000"
          aria-invalid={invalid('quote')}
          aria-describedby="testimonial-quote-error testimonial-quote-hint"
          class={control('md', 'multiline')}
        >
          {quote}
        </textarea>
        {/* The rule and the live count on one line under the field. */}
        <span class="mt-2 flex justify-between gap-4 text-sm text-fg-muted">
          <span id="testimonial-quote-hint">Mindestens 10, höchstens 1000 Zeichen.</span>
          <span class="tabular-nums" aria-hidden="true">
            {/* Counted as the browser counts the field: a line break is one character. */}
            <span data-char-count>{quote.replace(/\r\n/g, '\n').length}</span>
            /1000
          </span>
        </span>
      </Field>

      <Field for="author_name" label="Dein Name" optional hint="Leer lassen, wenn du anonym bleiben möchtest.">
        <input
          type="text"
          id="author_name"
          name="author_name"
          value={typed.author_name}
          placeholder="z. B. Michael"
          maxlength="255"
          aria-invalid={invalid('author_name')}
          class={control()}
        />
      </Field>

      <Field for="role" label="Ergänzung zu deinem Namen" optional>
        <input
          type="text"
          id="role"
          name="role"
          value={typed.role}
          placeholder="z. B. zum ersten Mal dabei"
          maxlength="255"
          aria-invalid={invalid('role')}
          class={control()}
        />
      </Field>

      <PrivacyConsent errorId="testimonial-privacy-error" error={errors.privacy} checked={typed.privacy === 'on'}>
        gelesen und bin damit einverstanden, dass meine Angaben für die Veröffentlichung gespeichert werden.
      </PrivacyConsent>

      <div class="grid justify-items-start gap-3">
        <Button type="submit" size="lg" class="max-sm:w-full">
          Erfahrung teilen
        </Button>
      </div>
      <FormStatus form="testimonial" error={refusal(result)} message={message} />
    </form>
  )
}

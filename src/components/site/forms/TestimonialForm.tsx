import { control, cx } from '@lib/ui'

import Field from '@components/shared/Field'
import FormStatus from '@components/site/forms/FormStatus'
import Honeypot from '@components/site/forms/Honeypot'
import PrivacyConsent from '@components/site/forms/PrivacyConsent'
import Button from '@components/site/ui/Button'

/**
 * "Teile deine Erfahrung" — stored unpublished for moderation. Required fields carry `required`; the rest say "(optional)".
 * lib/form.ts sends it by fetch to its POST handler (`/api/stimme`) and answers in place: the message under the
 * button and an empty form, or each field's message under the field with the entries kept.
 * `TestimonialForm.client.ts` keeps the character count.
 */
interface Props {
  class?: string
}

export default function TestimonialForm({ class: className }: Props) {
  return (
    <form
      id="testimonial"
      method="post"
      action="/api/stimme"
      data-form="testimonial"
      data-track="testimonial"
      data-track-context="{}"
      class={cx('grid gap-6', className)}
    >
      <Honeypot />

      <Field for="quote" label="Deine Erfahrung" errorId="testimonial-quote-error">
        <textarea
          id="quote"
          name="quote"
          rows={6}
          placeholder="Was möchtest du über den Abend erzählen?"
          required
          minlength={10}
          maxlength={1000}
          aria-describedby="testimonial-quote-error testimonial-quote-hint"
          class={control('md', 'multiline')}
        ></textarea>
        {/* The rule and the live count on one line under the field. */}
        <span class="mt-2 flex justify-between gap-4 text-sm text-fg-muted">
          <span id="testimonial-quote-hint">Mindestens 10, höchstens 1000 Zeichen.</span>
          <span class="tabular-nums" aria-hidden="true">
            {/* The count follows the typing (TestimonialForm.client.ts). */}
            <span data-char-count>0</span>
            /1000
          </span>
        </span>
      </Field>

      <Field for="author_name" label="Dein Name" optional hint="Leer lassen, wenn du anonym bleiben möchtest.">
        <input type="text" id="author_name" name="author_name" placeholder="z. B. Michael" maxlength={255} class={control()} />
      </Field>

      <Field for="role" label="Ergänzung zu deinem Namen" optional>
        <input type="text" id="role" name="role" placeholder="z. B. zum ersten Mal dabei" maxlength={255} class={control()} />
      </Field>

      <PrivacyConsent errorId="testimonial-privacy-error">
        gelesen und bin damit einverstanden, dass meine Angaben für die Veröffentlichung gespeichert werden.
      </PrivacyConsent>

      <div class="grid justify-items-start gap-3">
        <Button type="submit" size="lg" class="max-sm:w-full">
          Erfahrung teilen
        </Button>
      </div>
      <FormStatus form="testimonial" />
    </form>
  )
}

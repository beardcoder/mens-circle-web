/**
 * "Teile deine Erfahrung", a client component: stored unpublished for moderation.
 * Required fields carry `required`; the rest say "(optional)". Sent by fetch to its POST
 * handler (`/api/stimme`): the message under the button and an empty form, or each
 * field's message under the field with the entries kept. The count under the text
 * follows the typing.
 */
import { useState } from 'hono/jsx'
import { button, control, cx } from '@lib/ui'

import Field from '@components/shared/Field'
import Form, { fieldControl, FormStatus, Submit } from '@components/shared/Form'
import { island } from '@components/shared/island'
import Honeypot from '@components/site/forms/Honeypot'
import PrivacyConsent from '@components/site/forms/PrivacyConsent'

function TestimonialForm({ class: className }: { class?: string }) {
  const [count, setCount] = useState(0)

  return (
    <Form id="testimonial" action="/api/stimme" name="testimonial" track="testimonial" onSuccess={() => setCount(0)} class={cx('grid gap-6', className)}>
      <Honeypot />

      <Field label="Deine Erfahrung" name="quote">
        <textarea
          {...fieldControl('testimonial', 'quote')}
          rows={6}
          placeholder="Was möchtest du über den Abend erzählen?"
          required
          minlength={10}
          maxlength={1000}
          aria-describedby="testimonial-quote-error testimonial-quote-hint"
          onInput={(input: Event) => setCount((input.target as HTMLTextAreaElement).value.length)}
          class={control('md', 'multiline')}
        ></textarea>
        {/* The rule and the live count on one line under the field. */}
        <span class="mt-2 flex justify-between gap-4 text-sm text-fg-muted">
          <span id="testimonial-quote-hint">Mindestens 10, höchstens 1000 Zeichen.</span>
          <span data-char-count aria-hidden="true" class="tabular-nums">
            {count}/1000
          </span>
        </span>
      </Field>

      <Field label="Dein Name" name="author_name" optional hint="Leer lassen, wenn du anonym bleiben möchtest.">
        <input {...fieldControl('testimonial', 'author_name')} type="text" placeholder="z. B. Michael" maxlength={255} class={control()} />
      </Field>

      <Field label="Ergänzung zu deinem Namen" name="role" optional>
        <input {...fieldControl('testimonial', 'role')} type="text" placeholder="z. B. zum ersten Mal dabei" maxlength={255} class={control()} />
      </Field>

      <PrivacyConsent>gelesen und bin damit einverstanden, dass meine Angaben für die Veröffentlichung gespeichert werden.</PrivacyConsent>

      <div class="grid justify-items-start gap-3">
        <Submit class={cx(button({ size: 'lg' }), 'max-sm:w-full')}>Erfahrung teilen</Submit>
      </div>
      <FormStatus />
    </Form>
  )
}

export default island('TestimonialForm', TestimonialForm)

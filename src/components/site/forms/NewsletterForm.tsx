import { button, control, cx, fieldLabel } from '@lib/ui'

import Form, { FieldError, FormStatus, Submit } from '@components/shared/Form'
import { island } from '@components/shared/island'
import Honeypot from '@components/site/forms/Honeypot'

interface Props {
  context?: Record<string, string>
  id?: string
  class?: string
}

function NewsletterForm({ context = {}, id = 'newsletter-form', class: className }: Props) {
  return (
    <Form id={id} action="/api/newsletter" name="newsletter" track="newsletter" context={context} class={cx('@container grid max-w-xl gap-4', className)}>
      <Honeypot />

      <div class="flex flex-col items-stretch gap-3 @lg:flex-row @lg:items-end">
        <div class="min-w-0 flex-1">
          <label class={fieldLabel} for={`${id}-email`}>
            E-Mail-Adresse
          </label>
          <input
            id={`${id}-email`}
            type="email"
            name="email"
            placeholder="name@beispiel.de"
            required
            autocomplete="email"
            inputmode="email"
            aria-describedby={`${id}-email-error`}
            class={control()}
          />
        </div>
        <Submit class={cx(button({ variant: 'secondary' }), 'shrink-0')}>Für neue Termine eintragen</Submit>
      </div>
      <FieldError name="email" />
      <FormStatus />
    </Form>
  )
}

export default island('NewsletterForm', NewsletterForm)

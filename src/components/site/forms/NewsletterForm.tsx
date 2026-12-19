import { formAction } from '@lib/form-action'
import { cx } from '@lib/jsx'
import { control, fieldError, fieldLabel } from '@lib/ui'

import FormStatus from '@components/site/forms/FormStatus'
import Honeypot from '@components/site/forms/Honeypot'
import Button from '@components/site/ui/Button'

/**
 * One address into the listmonk list. It posts to `/newsletter`, which answers the form
 * sent without JavaScript; with it, `NewsletterForm.client.ts` sends it in place.
 */
interface Props {
  /** Analytics context sent with the Umami events. */
  context?: Record<string, string>
  /** The form's id; also prefixes the field ids, so a page can render it twice. */
  id?: string
  class?: string
}

export default function NewsletterForm({ context = {}, id = 'newsletter-form', class: className }: Props) {
  return (
    <form
      id={id}
      method="post"
      action={`/newsletter${formAction('newsletter.subscribe')}`}
      data-form="newsletter"
      data-track="newsletter"
      data-track-context={JSON.stringify(context)}
      class={cx('@container grid max-w-xl gap-4', className)}
    >
      <Honeypot />

      {/* Side by side only where the form itself has the room (a container query), not where the screen has it. */}
      <div class="flex flex-col items-stretch gap-3 @lg:flex-row @lg:items-end">
        {/* A real, visible <label>, not an aria-label over a placeholder. */}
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
        <Button type="submit" variant="secondary" class="shrink-0">
          Für neue Termine eintragen
        </Button>
      </div>
      <span class={fieldError} id={`${id}-email-error`} hidden></span>
      <FormStatus form={id} />
    </form>
  )
}

import type { PropsWithChildren } from 'hono/jsx'
import { checkbox, link } from '@lib/ui'

import { FieldError, useFormId } from '@components/shared/Form'

/** The required consent box of a public form: the link to the privacy policy, what is agreed to (children), and its error line. */
export default function PrivacyConsent({ children }: PropsWithChildren) {
  const form = useFormId()

  return (
    <div>
      <label class="flex cursor-pointer items-start gap-3">
        <input type="checkbox" name="privacy" value="on" required class={checkbox} aria-describedby={`${form}-privacy-error`} />
        <span class="text-base text-fg">
          Ich habe die{' '}
          <a href="/datenschutz" target="_blank" rel="noopener" class={link}>
            Datenschutzerklärung
            <span class="sr-only"> (öffnet in neuem Tab)</span>
          </a>{' '}
          {children}
        </span>
      </label>
      <FieldError name="privacy" />
    </div>
  )
}

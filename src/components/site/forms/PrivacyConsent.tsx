import type { PropsWithChildren } from '@kitajs/html'
import { checkbox, fieldError, link } from '@lib/ui'

/** The required consent box of a public form: the link to the privacy policy, what is agreed to (children), and its error line. */
interface Props extends PropsWithChildren {
  /** The error line's id, `<form id>-privacy-error`, where lib/form.ts writes. */
  errorId: string
}

export default function PrivacyConsent({ errorId, children }: Props) {
  return (
    <div>
      <label class="flex cursor-pointer items-start gap-3">
        <input type="checkbox" name="privacy" value="on" required class={checkbox} aria-describedby={errorId} />
        <span class="text-base text-fg">
          Ich habe die{' '}
          <a href="/datenschutz" target="_blank" rel="noopener" class={link}>
            Datenschutzerklärung
            <span class="sr-only"> (öffnet in neuem Tab)</span>
          </a>{' '}
          {children}
        </span>
      </label>
      <span id={errorId} class={fieldError} hidden></span>
    </div>
  )
}

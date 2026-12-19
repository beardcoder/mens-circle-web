import type { PropsWithChildren } from '@kitajs/html'
import { fieldError, fieldHint, fieldLabel } from '@lib/ui'

/**
 * A form field: the visible label, the control (children), an optional hint and the
 * error line that lib/form.ts writes (`<form id>-<name>-error`). The same family
 * on every form.
 */
interface Props extends PropsWithChildren {
  /** The control's id. */
  for: string
  label: string
  optional?: boolean
  hint?: string
  hintId?: string
  errorId?: string
  /** A message the server already knows (a form posted without JavaScript). */
  error?: string
  class?: string
}

export default function Field({ for: htmlFor, label, optional = false, hint, hintId, errorId, error = '', class: className, children }: Props) {
  return (
    <div class={className}>
      <label for={htmlFor} class={fieldLabel}>
        {label}
        {optional && <span class="font-normal text-fg-muted"> (optional)</span>}
      </label>
      {children}
      {hint && (
        <span id={hintId} class={fieldHint}>
          {hint}
        </span>
      )}
      {errorId && (
        <span id={errorId} class={fieldError} hidden={!error}>
          {error}
        </span>
      )}
    </div>
  )
}

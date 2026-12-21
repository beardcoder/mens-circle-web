import type { PropsWithChildren } from 'hono/jsx'
import { fieldHint, fieldLabel } from '@lib/ui'

import { FieldError } from '@components/shared/Form'

/**
 * A form field: the visible label, the control (children), an optional hint and, for a
 * control the handler checks (`name`), its error line (`<form id>-<name>-error`), empty
 * and hidden until the handler refuses the field. The same family on every form.
 */
interface Props extends PropsWithChildren {
  /** The control's id. */
  for: string
  label: string
  optional?: boolean
  hint?: string
  hintId?: string
  /** The control's name: its error line. */
  name?: string
  class?: string
}

export default function Field({ for: htmlFor, label, optional = false, hint, hintId, name, class: className, children }: Props) {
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
      {name && <FieldError name={name} />}
    </div>
  )
}

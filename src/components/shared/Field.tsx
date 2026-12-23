import type { PropsWithChildren } from 'hono/jsx'
import { fieldHint, fieldLabel } from '@lib/ui'

import { FieldError, useFormId } from '@components/shared/Form'

interface Props extends PropsWithChildren {
  label: string
  name: string
  optional?: boolean
  hint?: string
  class?: string
}

export default function Field({ label, name, optional = false, hint, class: className, children }: Props) {
  const id = `${useFormId()}-${name}`

  return (
    <div class={className}>
      <label for={id} class={fieldLabel}>
        {label}
        {optional && <span class="font-normal text-fg-muted"> (optional)</span>}
      </label>
      {children}
      {hint && (
        <span id={`${id}-hint`} class={fieldHint}>
          {hint}
        </span>
      )}
      <FieldError name={name} />
    </div>
  )
}

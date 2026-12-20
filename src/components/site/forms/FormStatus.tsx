import { cx, formStatus } from '@lib/ui'

/**
 * The line under a form's button where lib/form.ts says what the POST handler answered: sent, or what to fix.
 * Empty and hidden until then.
 */
interface Props {
  /** The form's id; the line is `<id>-status`. */
  form: string
  class?: string
}

export default function FormStatus({ form, class: className }: Props) {
  return <p id={`${form}-status`} data-form-status aria-live="polite" hidden class={cx(formStatus, className)}></p>
}

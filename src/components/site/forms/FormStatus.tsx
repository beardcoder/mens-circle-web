import { formStatus } from '@lib/ui'

/**
 * The line under a form's button where lib/form.ts says what happened: sent, or what to fix. Empty and hidden
 * until then, unless the server already answered the form (a form posted without JavaScript): `error` when it
 * refused, `message` when it took it.
 */
interface Props {
  /** The form's id; the line is `<id>-status`. */
  form: string
  error?: string
  message?: string
}

export default function FormStatus({ form, error, message }: Props) {
  if (error) {
    return (
      <p id={`${form}-status`} data-form-status role="alert" data-tone="error" class={formStatus}>
        {error}
      </p>
    )
  }

  if (message) {
    return (
      <p id={`${form}-status`} data-form-status role="status" data-tone="success" class={formStatus}>
        {message}
      </p>
    )
  }

  return <p id={`${form}-status`} data-form-status aria-live="polite" hidden class={formStatus}></p>
}

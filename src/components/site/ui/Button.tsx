import type { PropsWithChildren } from '@kitajs/html'
import { button, type ButtonSize, type ButtonVariant, cx } from '@lib/ui'

/** A link styled as a button when it has an `href`, a real `<button>` otherwise. */
interface Props extends PropsWithChildren {
  href?: string
  variant?: ButtonVariant
  size?: ButtonSize
  type?: 'button' | 'submit'
  class?: string
  [attribute: string]: unknown
}

export default function Button({ href, variant = 'primary', size = 'md', type = 'button', class: className, children, ...attributes }: Props) {
  const Tag = href ? 'a' : 'button'

  return (
    <Tag href={href} type={href ? undefined : type} class={cx(button({ variant, size }), className)} {...(attributes as Record<string, string>)}>
      <span data-label>{children}</span>
    </Tag>
  )
}

import type { PropsWithChildren } from 'hono/jsx'
import { button, type ButtonSize, type ButtonVariant, cx } from '@lib/ui'

/** A link styled as a button when it has an `href`, a real `<button>` otherwise. */
interface Props extends PropsWithChildren {
  href?: string
  variant?: ButtonVariant
  size?: ButtonSize
  class?: string
  [attribute: string]: unknown
}

export default function Button({ href, variant = 'primary', size = 'md', class: className, children, ...attributes }: Props) {
  const Tag = href ? 'a' : 'button'

  return (
    <Tag href={href} type={href ? undefined : 'button'} class={cx(button({ variant, size }), className)} {...(attributes as Record<string, string>)}>
      <span>{children}</span>
    </Tag>
  )
}

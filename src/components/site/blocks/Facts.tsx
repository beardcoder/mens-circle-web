import type { PropsWithChildren } from 'hono/jsx'

export default function Facts({ children }: PropsWithChildren) {
  return (
    <section aria-label="Auf einen Blick" class="py-section">
      <dl class="grid grid-cols-2 gap-y-8 lg:grid-cols-4">{children}</dl>
    </section>
  )
}

import type { PropsWithChildren } from 'hono/jsx'

import Container from '@components/shared/Container'

export default function Facts({ children }: PropsWithChildren) {
  return (
    <section aria-label="Auf einen Blick" class="py-section">
      <Container>
        <dl class="grid grid-cols-2 gap-x-6 gap-y-8 md:gap-x-8 lg:grid-cols-4">{children}</dl>
      </Container>
    </section>
  )
}

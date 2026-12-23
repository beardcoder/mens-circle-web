import type { PropsWithChildren } from 'hono/jsx'

import FireCircle from '@components/site/brand/FireCircle'
import Section from '@components/site/ui/Section'

interface Props extends PropsWithChildren {
  id: string
  people?: boolean
}

export default function NightScene({ id, people = true, children }: Props) {
  return (
    <Section
      id={id}
      ground="dark"
      space="none"
      cut="up"
      labelledby={`${id}-title`}
      class="on-scene isolate pb-land lg:pb-[32vw]"
      innerClass="grid items-start gap-x-grid gap-y-6 lg:grid-cols-12"
    >
      <FireCircle people={people} class="absolute inset-x-0 bottom-0 -z-10" />
      {children}
    </Section>
  )
}

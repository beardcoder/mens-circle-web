import type { Child, PropsWithChildren } from 'hono/jsx'

import Section from '@components/site/ui/Section'

interface Props extends PropsWithChildren {
  anchor: string
  title: string
  intro: string
  terms?: Child
}

export default function Agreements({ anchor, title, intro, terms, children }: Props) {
  return (
    <Section id={anchor} cut="down" labelledby={`${anchor}-title`}>
      <div class="grid items-end gap-x-grid gap-y-5 lg:grid-cols-12">
        <h2 id={`${anchor}-title`} data-reveal class="text-section lg:col-span-7">
          {title}
        </h2>
        <p class="max-w-[46ch] text-lg lg:col-span-5">{intro}</p>
      </div>
      <ol class="-mx-(--edge) mt-10 border-t-4 md:mt-14 border-line-bold">{children}</ol>
      <ul class="mt-12 grid gap-x-grid gap-y-8 md:mt-20 lg:grid-cols-3">{terms}</ul>
    </Section>
  )
}

export function Agreement({ letter, title, english, children }: PropsWithChildren<{ letter: string; title: string; english: string }>) {
  return (
    <li class="grid grid-cols-[auto_1fr] items-center gap-x-6 gap-y-2 border-b-2 border-line-bold px-(--edge) py-4 md:py-6 lg:grid-cols-12 lg:gap-x-grid">
      <span
        aria-hidden="true"
        data-reveal
        class="row-span-2 w-[0.62em] font-display text-[clamp(5rem,11vw,11rem)] leading-[0.82] font-extrabold text-accent lg:col-span-2 lg:row-span-1"
      >
        {letter}
      </span>
      <h3 class="text-[clamp(1.75rem,4.2vw,4rem)] leading-[0.95] break-words lg:col-span-5">
        {title}
        <span lang="en" class="mt-1 block font-sans text-base font-normal tracking-normal text-fg-muted">
          {english}
        </span>
      </h3>
      <p class="max-w-[46ch] lg:col-span-5">{children}</p>
    </li>
  )
}

export function Term({ title, children }: PropsWithChildren<{ title: string }>) {
  return (
    <li class="border-t-4 border-line-bold pt-4">
      <h3 class="text-sub">{title}</h3>
      <p class="mt-3">{children}</p>
    </li>
  )
}

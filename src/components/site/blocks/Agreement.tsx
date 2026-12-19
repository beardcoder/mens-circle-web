import type { PropsWithChildren } from '@kitajs/html'

interface Props extends PropsWithChildren {
  letter: string
  title: string
  /** The English word the letter comes from. */
  english: string
}

export default function Agreement({ letter, title, english, children }: Props) {
  return (
    <li class="grid grid-cols-[auto_1fr] items-center gap-x-6 gap-y-2 border-b-2 border-line-bold px-(--edge) py-4 md:py-6 lg:grid-cols-12 lg:gap-x-12">
      <span
        aria-hidden="true"
        data-reveal
        class="row-span-2 w-[0.62em] font-display text-[clamp(5rem,11vw,11rem)] leading-[0.82] font-extrabold text-accent lg:col-span-2 lg:row-span-1"
      >
        {letter}
      </span>
      <h3 class="text-[clamp(1.75rem,4.2vw,4rem)] leading-[0.95] break-words lg:col-span-6">
        {title}
        <span lang="en" class="mt-1 block font-sans text-base font-normal tracking-normal text-fg-muted">
          {english}
        </span>
      </h3>
      <p class="max-w-[44ch] lg:col-span-4">{children}</p>
    </li>
  )
}

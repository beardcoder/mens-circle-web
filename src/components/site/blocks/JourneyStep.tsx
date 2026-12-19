import type { PropsWithChildren } from '@kitajs/html'

interface Props extends PropsWithChildren {
  title: string
  number: number
}

/** A numeral in the ember standing on a thick rule, the step's name and words under it. */
export default function JourneyStep({ title, number, children }: Props) {
  return (
    <li itemprop="itemListElement" itemscope itemtype="https://schema.org/ListItem" class="border-t-4 border-line-bold pr-6">
      <meta itemprop="position" content={String(number)} />
      <span aria-hidden="true" data-reveal class="mt-[-0.55em] block w-max bg-surface pr-3 font-display text-index font-extrabold text-accent">
        {number}
      </span>
      <h3 itemprop="name" class="mt-5 text-sub">
        {title}
      </h3>
      <p itemprop="description" class="mt-3">
        {children}
      </p>
    </li>
  )
}

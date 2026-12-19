import type { PropsWithChildren } from '@kitajs/html'

interface Props extends PropsWithChildren {
  title: string
  /** How far the title steps in from the left, in percent of its column (less on phones, more on wide
   *  windows). Only the title steps: the reasons keep one column, so they read as one list. */
  indent: number
}

export default function NotRequiredItem({ title, indent, children }: Props) {
  return (
    <li class="grid gap-x-12 gap-y-3 border-b-2 border-line-bold py-6 pr-(--edge) md:grid-cols-12 md:items-baseline md:py-7" style={`--indent: ${indent}%`}>
      <h3 class="pl-[calc(var(--indent)*0.4)] text-[clamp(2rem,4.6vw,4.25rem)] leading-none md:col-span-7 md:pl-(--indent) xl:pl-[calc(var(--indent)*1.5)]">
        <span class="sr-only">Nicht nötig: </span>
        <span data-strike>{title}</span>
      </h3>
      <p class="max-w-[46ch] md:col-span-5">{children}</p>
    </li>
  )
}

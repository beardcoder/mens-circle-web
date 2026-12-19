import { cx } from '@lib/jsx'

/**
 * The breath pacer: a hexagon that widens for about four seconds and releases for
 * six, with "Ein" or "Aus" in its centre (global.css, "Fire, breath and land").
 * Decorative; without motion it rests and shows no word.
 */
interface Props {
  class?: string
}

const hexagon = '200,20 356,110 356,290 200,380 44,290 44,110'

export default function BreathPacer({ class: className = 'max-w-md' }: Props) {
  return (
    <div aria-hidden="true" class={cx('@container relative mx-auto w-full', className)}>
      <svg viewBox="0 0 400 400" class="w-full overflow-visible">
        <polygon points={hexagon} fill="none" class="stroke-moss" stroke-width="2" />
        <polygon data-breath="late" points={hexagon} fill="none" class="stroke-moss" stroke-width="3" />
        <polygon data-breath points={hexagon} fill="none" class="stroke-accent" stroke-width="6" />
      </svg>
      <p data-breath-word="in" class="absolute inset-0 grid place-items-center font-display text-[24cqw] leading-none font-extrabold">
        Ein
      </p>
      <p data-breath-word="out" class="absolute inset-0 grid place-items-center font-display text-[24cqw] leading-none font-extrabold">
        Aus
      </p>
    </div>
  )
}

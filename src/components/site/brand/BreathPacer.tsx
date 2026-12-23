import { cx } from '@lib/ui'

interface Props {
  class?: string
}

const rings = [
  { r: 196, fill: 'fill-(--scene-ring-3)', breath: 'last' },
  { r: 152, fill: 'fill-(--scene-ring-2)', breath: 'late' },
  { r: 108, fill: 'fill-(--scene-ring-1)', breath: 'first' },
]

export default function BreathPacer({ class: className }: Props) {
  return (
    <div aria-hidden="true" class={cx('scene @container relative w-full', className)}>
      <svg viewBox="0 0 400 400" class="w-full overflow-visible">
        {rings.map((ring) => (
          <circle data-breath={ring.breath} class={ring.fill} cx="200" cy="200" r={ring.r} />
        ))}
        <circle data-breath="first" class="fill-accent" cx="200" cy="200" r="70" />
      </svg>
      <p data-breath-word="in" class="absolute inset-0 grid place-items-center font-display text-[13cqw] leading-none font-extrabold text-on-accent">
        Ein
      </p>
      <p data-breath-word="out" class="absolute inset-0 grid place-items-center font-display text-[13cqw] leading-none font-extrabold text-on-accent">
        Aus
      </p>
    </div>
  )
}

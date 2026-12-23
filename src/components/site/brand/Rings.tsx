import { cx } from '@lib/ui'
import { disc, moonPath, rings } from '@lib/fire-scene'

const fills = ['fill-(--scene-ring-4)', 'fill-(--scene-ring-3)', 'fill-(--scene-ring-2)', 'fill-(--scene-ring-1)']
const outer = rings[0]

export default function Rings({ class: className }: { class?: string }) {
  return (
    <div aria-hidden="true" class={cx('scene pointer-events-none', className)}>
      <svg viewBox={`${disc.x - outer} ${disc.y - outer} ${2 * outer} ${2 * outer}`} class="block w-full">
        {rings.map((r, i) => (
          <circle class={fills[i]} cx={disc.x} cy={disc.y} r={r} />
        ))}
        <circle class="fill-(--scene-disc)" cx={disc.x} cy={disc.y} r={disc.r} />
        <path class="fill-(--scene-disc-lit)" d={moonPath(new Date())} />
      </svg>
    </div>
  )
}

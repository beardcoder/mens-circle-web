import { cx } from '@lib/ui'
import {
  circleOf,
  disc,
  field,
  flames,
  freeSeat,
  hills,
  LAND,
  light,
  logs,
  moonPath,
  rings,
  type Seat,
  SKY,
  smoke,
  soil,
  stars,
  stones,
  trees,
  WIDTH,
} from '@lib/fire-scene'

interface Props {
  people?: boolean
  seats?: { total: number; taken: number }
  still?: boolean
  class?: string
}

const sparks = [
  [47, 0, 7, 2],
  [49, 1.4, 9, -3],
  [50, 3.1, 6, 4],
  [51, 0.7, 8, -1],
  [52, 4.2, 7.5, 3],
  [48, 2.2, 10, -4],
  [53, 5.5, 6.5, 2],
  [50, 1.1, 8.5, 5],
  [49, 3.8, 7, -2],
  [51, 6.3, 9, 3],
  [48, 7.1, 8, 1],
  [52, 8.4, 6, -3],
]

const ringFills = ['fill-(--scene-ring-4)', 'fill-(--scene-ring-3)', 'fill-(--scene-ring-2)', 'fill-(--scene-ring-1)']
const lightFills = ['fill-(--scene-light-1)', 'fill-(--scene-light-2)', 'fill-(--scene-light-3)']
const hillFills = ['fill-(--scene-hill-far)', 'fill-(--scene-hill-near)']

const HEIGHT = SKY + LAND
const frame = { viewBox: `0 ${-SKY} ${WIDTH} ${HEIGHT}`, preserveAspectRatio: 'xMidYMax slice' }

function Man({ seat }: { seat: Seat }) {
  return (
    <g>
      {seat.body.map((points) => (
        <polygon class={seat.near ? 'fill-(--scene-man)' : 'fill-(--scene-man-far)'} points={points} />
      ))}
      {seat.arm && <polygon class="fill-(--scene-arm)" points={seat.arm} />}
      {seat.lit.map((points) => (
        <polygon class="fill-accent" points={points} />
      ))}
    </g>
  )
}

export default function FireCircle({ people = true, seats, still = false, class: className }: Props) {
  const circle = seats ? circleOf(seats.total + 1, seats.taken) : circleOf()

  return (
    <div
      aria-hidden="true"
      class={cx('scene pointer-events-none aspect-[690/1020] w-full overflow-hidden md:aspect-[1000/1020] lg:aspect-[1440/1020]', className)}
    >
      <svg {...frame} data-rings={!still || undefined} class="absolute inset-0 size-full">
        {rings.map((r, i) => (
          <circle class={ringFills[i]} cx={disc.x} cy={disc.y} r={r} />
        ))}
      </svg>
      <svg {...frame} class="relative block size-full">
        {stars.map((points) => (
          <polygon class="fill-(--scene-star)" points={points} />
        ))}
        <circle class="fill-(--scene-disc)" cx={disc.x} cy={disc.y} r={disc.r} />
        <path class="fill-(--scene-disc-lit)" d={moonPath(new Date())} />
        {hills.map((points, i) => (
          <polygon class={hillFills[i]} points={points} />
        ))}
        {trees.map((points) => (
          <polygon class="fill-(--scene-tree)" points={points} />
        ))}
        <polygon class="fill-(--scene-field)" points={field} />
        {light.map((points, i) => (
          <polygon class={lightFills[i]} points={points} />
        ))}
        <polygon class="fill-(--scene-soil)" points={soil} />
        {people && circle.seated.map((seat) => <polygon class="fill-(--scene-shadow)" points={seat.shadow} />)}
        {people && circle.seated.map((seat) => !seat.near && <Man seat={seat} />)}
        {!still && smoke.map((points, i) => <polygon data-smoke style={`--wait:${i * -3}s`} class="fill-(--scene-smoke)" points={points} />)}
        {stones.map((points, i) => (
          <polygon class={i % 2 ? 'fill-(--scene-stone-1)' : 'fill-(--scene-stone-2)'} points={points} />
        ))}
        {logs.map((points) => (
          <polygon class="fill-(--scene-log)" points={points} />
        ))}
        <g transform={`translate(720 412) scale(${circle.flameScale}) translate(-720 -412)`}>
          <g data-flame="outer">
            <polygon class="fill-(--scene-flame-outer)" points={flames.outer} />
          </g>
          <g data-flame="inner">
            <polygon class="fill-accent" points={flames.inner} />
          </g>
          <g data-flame="inner">
            <polygon class="fill-(--scene-flame-warm)" points={flames.warm} />
          </g>
          <g data-flame="core">
            <polygon class="fill-(--scene-flame-core)" points={flames.core} />
          </g>
        </g>
        {people &&
          circle.empty.map((points) => (
            <polygon fill="none" class="stroke-(color:--scene-flame-warm)" stroke-width="2" stroke-dasharray="7 6" points={points} />
          ))}
        {people && <polygon class="fill-(--scene-light-3) stroke-accent" stroke-width="3" points={freeSeat} />}
        {people && circle.seated.map((seat) => seat.near && <Man seat={seat} />)}
      </svg>
      {sparks.slice(0, still ? 0 : circle.embers).map(([left, wait, dur, drift]) => (
        <span data-spark style={`left:${left}%;--wait:${wait}s;--dur:${dur}s;--drift:${drift}rem`} />
      ))}
    </div>
  )
}

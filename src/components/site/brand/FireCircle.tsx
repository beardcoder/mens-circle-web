import { cx } from '@lib/ui'
import { atSeat, circleOf, figure, figureLit, flames, freeSeat, ground, horizon, logs, moonPath, skyStars, stars, stones, tones } from '@lib/fire-scene'

/**
 * The fire circle: a wide evening plain with a fire in the middle and men sitting
 * in a circle around it; the place at the front stays free, for the visitor. The
 * horizon's ridges drift with the scroll (`data-ridge`), smoke rises, the flames
 * flicker, and embers rise from the fire (global.css, "Fire, breath
 * and land"). Decorative. It is never lower than a fifth of the window's width:
 * the box crops the drawing from the top, and lower than that it would cut the
 * flames and the heads of the men behind the fire. Geometry in lib/fire-scene.ts.
 *
 * `seats` draws one evening: every registration sits at the fire, the free places
 * are outlined, and the fire burns bigger as the circle fills. `sky` adds that many
 * units of sky above the box, for a backdrop behind a page's opening: more stars,
 * the moon higher up, and smoke that rises into it. The moon shows its real phase.
 */
interface Props {
  people?: boolean
  /** The evening's places (the visitor's included) and how many are taken; without it the site's circle of six. */
  seats?: { total: number; taken: number }
  /** Extra sky above the 1440 × 520 box, in its units. */
  sky?: number
  /** The moon's centre in the box (before `sky` lifts it). */
  moon?: { x: number; y: number }
  /** Without smoke and embers: a printed page shows no animation. */
  still?: boolean
  class?: string
}

/** left %, delay s, duration s, drift rem */
const sparkList = [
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

export default function FireCircle({ people = true, seats: places, sky = 0, moon = { x: 1180, y: 96 }, still = false, class: className }: Props) {
  // The site's circle keeps its seven places: six men and the visitor's.
  const circle = places ? circleOf(places.total + 1, places.taken) : circleOf()
  const seatsBehind = circle.seated.filter((s) => !s.front)
  const seatsInFront = circle.seated.filter((s) => s.front)
  const allStars = sky > 0 ? [...stars, ...skyStars(sky)] : stars
  const moonY = moon.y - sky
  const lit = moonPath(new Date(), moon.x, moonY, 22)
  // Embers start at the fire, wherever it stands in a taller box.
  const sparkBottom = (22 * 520) / (520 + sky)
  const smokeRise = 150 + sky * 0.6

  return (
    <div aria-hidden="true" class={cx('pointer-events-none relative w-full overflow-hidden', 'min-h-[20vw]', className)}>
      <svg class="block size-full" viewBox={`0 ${-sky} 1440 ${520 + sky}`} preserveAspectRatio="xMidYMax slice">
        {allStars.map((points) => (
          <polygon class="fill-fg-muted" opacity="0.55" points={points} />
        ))}
        <g>
          <circle cx={moon.x} cy={moonY} r="22" fill="none" class="stroke-fg-muted" stroke-width="1.5" opacity="0.35" />
          <path class="fill-fg-muted" opacity="0.8" d={lit} />
        </g>
        {horizon.map((layer) => (
          <g data-ridge style={`--depth:${layer.depth}`}>
            <polygon fill={layer.fill} points={layer.points} />
          </g>
        ))}
        {ground.map((layer) => (
          <polygon fill={layer.fill} points={layer.points} />
        ))}
        {people && circle.seated.map((s) => <polygon fill={tones.shadow} opacity="0.7" points={s.shadow} />)}
        {people &&
          seatsBehind.map((s) => (
            <g>
              {figure.map((part) => (
                <polygon class="fill-fg-muted" points={atSeat(part, s)} />
              ))}
              {figureLit.map((facet) => (
                <polygon class="fill-accent" opacity="0.85" points={atSeat(facet, s)} />
              ))}
            </g>
          ))}
        {!still && (
          <>
            <polygon data-smoke style={`--wait:0s;--rise:-${smokeRise}px`} class="fill-fg-muted" points="716,300 728,288 734,304 722,314" />
            <polygon data-smoke style={`--wait:-3s;--rise:-${smokeRise}px`} class="fill-fg-muted" points="704,292 714,278 722,296 710,304" />
            <polygon data-smoke style={`--wait:-6s;--rise:-${smokeRise}px`} class="fill-fg-muted" points="728,296 740,284 744,300 734,310" />
          </>
        )}
        {stones.map((stone) => (
          <polygon fill={stone.fill} points={stone.points} />
        ))}
        {logs.map((points) => (
          <polygon fill="#1a1d1c" points={points} />
        ))}
        <g transform={`translate(722 414) scale(${circle.flameScale}) translate(-722 -414)`}>
          <g data-flame="outer">
            <polygon fill={tones.flameOuter} points={flames.outer} />
          </g>
          <g data-flame="inner">
            <polygon class="fill-accent" points={flames.inner} />
          </g>
          <g data-flame="core">
            <polygon fill={tones.flameCore} points={flames.core} />
          </g>
        </g>
        {people && (
          <>
            {circle.empty.map((points) => (
              <polygon fill="none" class="stroke-accent" stroke-width="1.5" stroke-dasharray="4 4" opacity="0.6" points={points} />
            ))}
            <polygon fill="none" class="stroke-accent" stroke-width="2.5" points={freeSeat} />
            {seatsInFront.map((s) => (
              <g>
                {figure.map((part) => (
                  <polygon fill="#1a1d1c" points={atSeat(part, s)} />
                ))}
                {figureLit.map((facet) => (
                  <polygon class="fill-accent" points={atSeat(facet, s)} />
                ))}
              </g>
            ))}
          </>
        )}
      </svg>
      {sparkList.slice(0, still ? 0 : circle.embers).map(([left, wait, dur, drift]) => (
        <span data-spark style={`bottom:${sparkBottom}%;left:${left}%;--wait:${wait}s;--dur:${dur}s;--drift:${drift}rem`} />
      ))}
    </div>
  )
}

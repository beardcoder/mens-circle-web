/**
 * Geometry of the fire circle (FireCircle.astro): a wide evening plain, a fire in
 * the middle, men sitting cross-legged around it, the place at the front left free
 * for the visitor. Coordinates in a 1440 × 520 box, straight edges only. The
 * colours of the land are the drawing's own palette (moss, lichen, stone); the
 * people, the fire and the sky take the theme's roles in the component.
 */
/** The drawing's own tones beside the land layers: shadows, the soil at the foot, the outer flame and its core. */
export const tones = { shadow: '#26302b', soil: '#2a3530', flameOuter: '#b8370f', flameCore: '#f4c9a8' }

export const FIRE = { x: 720, y: 412 }
const RX = 190
const RY = 52
/** Where the plain meets the hills, at the fire. */
const GROUND_TOP = 345

/**
 * Seven places evenly round the fire, 360/7° apart: six men and, at the front centre
 * (90°), the free place for the visitor. Angles run clockwise from the right, as on
 * screen (y grows downwards); with seven places none falls straight behind the fire,
 * and no two men stand behind one another at the sides, as eight or more would on so
 * flat a ring. The ring is close round the fire: the two men behind it sit just
 * beside the flames, and the outer men stay well inside a phone's crop (the box
 * shows about 600 of the 1440 units there).
 */
const PLACES = 7
const FREE = 90

export interface Seat {
  x: number
  y: number
  scaleX: number
  scaleY: number
  front: boolean
  shadow: string
}

export const seats: Seat[] = Array.from({ length: PLACES }, (_, i) => FREE + (360 / PLACES) * i)
  .filter((deg) => deg !== FREE)
  .map((deg) => {
    const rad = (deg * Math.PI) / 180
    const depth = (Math.sin(rad) + 1) / 2 // 0 = far side of the fire, 1 = near side
    const x = FIRE.x + RX * Math.cos(rad)
    const y = FIRE.y + RY * Math.sin(rad)
    // Nearer is larger, and nothing else: every man has the same build.
    const scale = 0.82 + 0.4 * depth
    // Shadow falls away from the fire, flattened like the ground.
    const dx = x - FIRE.x
    const dy = (y - FIRE.y) * 2.4
    const len = Math.hypot(dx, dy) || 1
    const sx = x + (dx / len) * 150 * scale
    // A shadow falling away behind the fire stays on the ground, below the horizon.
    const sy = Math.max(GROUND_TOP + 6, y + (dy / len) * 34 * scale)

    return {
      x,
      y,
      scaleX: scale * (x > FIRE.x ? -1 : 1), // figures are drawn lit from the right; mirror those sitting right of the fire
      scaleY: scale,
      front: Math.sin(rad) > 0.2,
      shadow: `${x - 40 * scale},${y} ${x + 40 * scale},${y} ${sx + 26 * scale},${sy} ${sx - 26 * scale},${sy}`,
    }
  })
  // Drawn from the back to the front, so a nearer man overlaps a farther one.
  .sort((a, b) => a.y - b.y)
export const seatsBehind = seats.filter((s) => !s.front)
export const seatsInFront = seats.filter((s) => s.front)

// A seated man, cross-legged, base centre at 0,0, the fire to his right.
export const figure = ['-46,0 -34,-14 0,-20 34,-14 46,0', '-22,-14 -18,-54 -8,-62 8,-62 18,-54 22,-14', '-7,-90 7,-90 13,-78 7,-66 -7,-66 -13,-78']
// Facets that catch the firelight.
export const figureLit = ['12,-60 18,-54 22,-14 13,-16', '7,-90 13,-78 7,-66 3,-78', '34,-14 46,0 28,0']

const octagon = (rx: number, ry: number, cy: number = FIRE.y): string =>
  [0, 45, 90, 135, 180, 225, 270, 315]
    .map((d) => `${(FIRE.x + rx * Math.cos((d * Math.PI) / 180)).toFixed(0)},${(cy + ry * Math.sin((d * Math.PI) / 180)).toFixed(0)}`)
    .join(' ')

export const freeSeat = octagon(34, 9, FIRE.y + RY + 4)

export const stars = [
  [120, 70],
  [310, 150],
  [470, 40],
  [640, 110],
  [900, 60],
  [1050, 170],
  [1210, 90],
  [1340, 200],
  [230, 240],
  [1130, 30],
].map(([x, y]) => `${x},${y - 4} ${x + 4},${y} ${x},${y + 4} ${x - 4},${y}`)

export const horizon = [
  { fill: '#c3c6b8', depth: 0.02, points: '0,330 200,318 420,326 640,312 860,322 1080,310 1300,320 1440,314 1440,520 0,520' },
  {
    fill: '#939d88',
    depth: 0.04,
    points:
      '0,352 60,346 84,310 108,346 160,344 300,350 480,340 700,348 900,338 1120,346 1250,342 1276,304 1302,342 1340,340 1362,316 1384,340 1440,344 1440,520 0,520',
  },
]
export const ground = [
  { fill: '#3b4a3a', points: '0,348 1440,342 1440,520 0,520' },
  { fill: '#2a3530', points: '0,486 1440,476 1440,520 0,520' },
  // Ground lit by the fire, in two flat steps.
  { fill: '#485845', points: octagon(300, 68) },
  { fill: '#5a6a50', points: octagon(140, 30) },
]

export const stones = [0, 52, 104, 156, 208, 260, 312].map((d, i) => {
  const r = (d * Math.PI) / 180
  const x = FIRE.x + 66 * Math.cos(r)
  const y = FIRE.y + 6 + 14 * Math.sin(r)
  return { fill: i % 2 ? '#6f7468' : '#585d53', points: `${x - 11},${y + 4} ${x - 6},${y - 6} ${x + 7},${y - 7} ${x + 12},${y + 3} ${x + 2},${y + 7}` }
})
export const logs = ['668,418 768,404 772,413 672,427', '672,404 772,418 768,427 668,413']
export const flames = {
  outer: '680,414 694,352 712,380 722,300 742,370 756,340 762,414',
  inner: '698,414 709,372 722,392 730,338 746,414',
  core: '714,414 722,388 730,414',
}

/** Places a figure polygon (points relative to the seat) at its seat, as absolute scene coordinates. */
export const atSeat = (points: string, seat: Seat): string =>
  points
    .split(' ')
    .map((pair) => pair.split(',').map(Number) as [number, number])
    .map(([x, y]) => `${(seat.x + x * seat.scaleX).toFixed(1)},${(seat.y + y * seat.scaleY).toFixed(1)}`)
    .join(' ')

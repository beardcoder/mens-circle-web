export const tones = { shadow: '#26302b', soil: '#2a3530', flameOuter: '#b8370f', flameCore: '#f4c9a8' }

const FIRE = { x: 720, y: 412 }
const RX = 190
const RY = 52
const GROUND_TOP = 345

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

const seatAt = (deg: number): Seat => {
  const rad = (deg * Math.PI) / 180
  const depth = (Math.sin(rad) + 1) / 2
  const x = FIRE.x + RX * Math.cos(rad)
  const y = FIRE.y + RY * Math.sin(rad)
  const scale = 0.82 + 0.4 * depth
  const dx = x - FIRE.x
  const dy = (y - FIRE.y) * 2.4
  const len = Math.hypot(dx, dy) || 1
  const sx = x + (dx / len) * 150 * scale
  const sy = Math.max(GROUND_TOP + 6, y + (dy / len) * 34 * scale)

  return {
    x,
    y,
    scaleX: scale * (x > FIRE.x ? -1 : 1),
    scaleY: scale,
    front: Math.sin(rad) > 0.2,
    shadow: `${x - 40 * scale},${y} ${x + 40 * scale},${y} ${sx + 26 * scale},${sy} ${sx - 26 * scale},${sy}`,
  }
}

const octagonAt = (cx: number, cy: number, rx: number, ry: number): string =>
  [0, 45, 90, 135, 180, 225, 270, 315]
    .map((d) => `${(cx + rx * Math.cos((d * Math.PI) / 180)).toFixed(1)},${(cy + ry * Math.sin((d * Math.PI) / 180)).toFixed(1)}`)
    .join(' ')

export interface Circle {
  seated: Seat[]
  empty: string[]
  flameScale: number
  embers: number
}

export const circleOf = (places = PLACES, taken = PLACES - 1): Circle => {
  const all = Math.min(Math.max(Math.round(places), 4), 14)
  const others = all - 1
  const held = Math.min(Math.max(Math.round(taken), 0), others)
  const seated: Seat[] = []
  const empty: string[] = []

  for (let i = 1; i < all; i++) {
    const seat = seatAt(FREE + (360 / all) * i)

    if (Math.floor((i * held) / others) === Math.floor(((i - 1) * held) / others)) {
      empty.push(octagonAt(seat.x, seat.y, 30 * seat.scaleY, 8 * seat.scaleY))
    } else {
      seated.push(seat)
    }
  }

  const fill = held / others

  return { seated: seated.sort((a, b) => a.y - b.y), empty, flameScale: Math.round((0.75 + 0.35 * fill) * 100) / 100, embers: 4 + Math.round(8 * fill) }
}

export const seats: Seat[] = circleOf().seated

export const figure = ['-46,0 -34,-14 0,-20 34,-14 46,0', '-22,-14 -18,-54 -8,-62 8,-62 18,-54 22,-14', '-7,-90 7,-90 13,-78 7,-66 -7,-66 -13,-78']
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

export const atSeat = (points: string, seat: Seat): string =>
  points
    .split(' ')
    .map((pair) => pair.split(',').map(Number) as [number, number])
    .map(([x, y]) => `${(seat.x + x * seat.scaleX).toFixed(1)},${(seat.y + y * seat.scaleY).toFixed(1)}`)
    .join(' ')

export const skyStars = (sky: number): string[] => {
  let seed = 7
  const next = (): number => {
    seed = (seed * 1664525 + 1013904223) % 2 ** 32

    return seed / 2 ** 32
  }

  return Array.from({ length: Math.floor(sky / 30) }, () => {
    const x = Math.round(next() * 1440)
    const y = Math.round(-sky + next() * sky)

    return `${x},${y - 3} ${x + 3},${y} ${x},${y + 3} ${x - 3},${y}`
  })
}

const NEW_MOON = Date.UTC(2000, 0, 6, 18, 14)
const SYNODIC_MONTH = 29.530588853

export const moonPhase = (at: Date): number => {
  const days = (at.getTime() - NEW_MOON) / 86_400_000
  const phase = (days / SYNODIC_MONTH) % 1

  return phase < 0 ? phase + 1 : phase
}

export const moonPath = (at: Date, cx: number, cy: number, r: number): string => {
  const phase = moonPhase(at)
  const rx = r * Math.abs(Math.cos(2 * Math.PI * phase))
  const outer = phase < 0.5 ? 1 : 0
  const inner = phase < 0.25 || (phase >= 0.5 && phase < 0.75) ? 0 : 1
  const n = (v: number): string => v.toFixed(1)

  return `M${n(cx)},${n(cy - r)} A${n(r)},${n(r)} 0 0 ${outer} ${n(cx)},${n(cy + r)} A${n(rx)},${n(r)} 0 0 ${inner} ${n(cx)},${n(cy - r)} Z`
}

type Point = readonly [number, number]
type Shape = readonly Point[]

const FIRE = { x: 720, y: 412 }
const RADIUS = { x: 300, y: 58 }
const PLACES = 7

export const LAND = 520
export const SKY = 500
export const WIDTH = 1440

export const disc = { x: 720, y: 232, r: 140 }
export const rings = [728, 518, 350, 224]

interface Figure {
  body: Shape[]
  arm?: Shape
  lit: Shape[]
}

const back: Figure = {
  body: [
    [
      [-50, 0],
      [-54, -8],
      [-44, -17],
      [-31, -20],
      [-25, -26],
      [-30, -38],
      [-34, -50],
      [-30, -60],
      [-18, -67],
      [-6, -70],
      [6, -70],
      [18, -67],
      [30, -60],
      [34, -50],
      [30, -38],
      [25, -26],
      [31, -20],
      [44, -17],
      [54, -8],
      [50, 0],
    ],
    [
      [-6, -68],
      [-5, -80],
      [5, -80],
      [6, -68],
    ],
    [
      [-10, -83],
      [-11, -92],
      [-7, -101],
      [0, -104],
      [7, -101],
      [11, -92],
      [10, -83],
      [6, -77],
      [-6, -77],
    ],
  ],
  lit: [
    [
      [7, -101],
      [11, -92],
      [10, -83],
      [6, -77],
      [5, -84],
      [7, -92],
    ],
    [
      [5, -78],
      [6, -70],
      [18, -67],
      [30, -60],
      [34, -50],
      [30, -38],
      [25, -26],
      [24, -38],
      [27, -49],
      [24, -56],
      [13, -62],
      [3, -65],
    ],
    [
      [25, -26],
      [31, -20],
      [44, -17],
      [54, -8],
      [50, 0],
      [44, -8],
      [30, -13],
    ],
  ],
}

const side: Figure = {
  body: [
    [
      [-34, 0],
      [-37, -10],
      [-33, -30],
      [-28, -46],
      [-19, -60],
      [-9, -67],
      [3, -66],
      [11, -56],
      [12, -40],
      [8, -22],
      [18, -34],
      [28, -45],
      [36, -44],
      [40, -34],
      [40, -12],
      [54, -6],
      [55, 0],
    ],
    [
      [-7, -62],
      [-6, -76],
      [6, -74],
      [6, -60],
    ],
    [
      [-6, -72],
      [-10, -80],
      [-11, -89],
      [-6, -97],
      [3, -101],
      [11, -98],
      [14, -91],
      [14, -87],
      [18, -82],
      [14, -80],
      [14, -73],
      [9, -67],
      [2, -68],
    ],
  ],
  arm: [
    [-15, -57],
    [-6, -61],
    [2, -54],
    [8, -38],
    [34, -51],
    [44, -52],
    [46, -47],
    [38, -43],
    [10, -27],
    [0, -29],
    [-10, -42],
  ],
  lit: [
    [
      [14, -91],
      [14, -87],
      [18, -82],
      [14, -80],
      [14, -73],
      [9, -67],
      [8, -72],
      [10, -80],
      [9, -88],
    ],
    [
      [3, -66],
      [11, -56],
      [12, -44],
      [8, -38],
      [4, -50],
    ],
    [
      [28, -45],
      [36, -44],
      [40, -34],
      [40, -12],
      [36, -10],
      [35, -32],
    ],
    [
      [40, -12],
      [54, -6],
      [55, 0],
      [40, -4],
    ],
    [
      [34, -51],
      [44, -52],
      [46, -47],
      [38, -43],
    ],
  ],
}

const facing: Figure = {
  body: [
    [
      [-48, 0],
      [-53, -8],
      [-42, -17],
      [-29, -20],
      [-25, -27],
      [-30, -38],
      [-33, -50],
      [-28, -60],
      [-17, -66],
      [-6, -69],
      [6, -69],
      [17, -66],
      [28, -60],
      [33, -50],
      [30, -38],
      [25, -27],
      [29, -20],
      [42, -17],
      [53, -8],
      [48, 0],
    ],
    [
      [-6, -66],
      [-5, -78],
      [5, -78],
      [6, -66],
    ],
    [
      [-9, -80],
      [-11, -91],
      [-6, -101],
      [0, -103],
      [6, -101],
      [11, -91],
      [9, -80],
      [4, -70],
      [-4, -70],
    ],
  ],
  arm: [
    [-22, -14],
    [-8, -22],
    [8, -22],
    [22, -14],
    [8, -8],
    [-8, -8],
  ],
  lit: [
    [
      [1, -94],
      [9, -92],
      [9, -82],
      [5, -76],
      [1, -78],
    ],
    [
      [6, -69],
      [17, -66],
      [26, -58],
      [22, -46],
      [20, -32],
      [10, -26],
      [4, -44],
    ],
    [
      [8, -22],
      [25, -27],
      [29, -20],
      [42, -17],
      [53, -8],
      [30, -10],
      [16, -13],
    ],
  ],
}

const speaking: Figure = {
  ...facing,
  body: [
    ...facing.body,
    [
      [18, -66],
      [30, -59],
      [40, -46],
      [53, -60],
      [55, -70],
      [62, -73],
      [65, -65],
      [60, -54],
      [45, -33],
      [36, -32],
      [25, -42],
    ],
  ],
  lit: [
    ...facing.lit,
    [
      [40, -46],
      [53, -60],
      [55, -70],
      [62, -73],
      [65, -65],
      [60, -54],
      [47, -38],
    ],
  ],
}

export interface Seat {
  body: string[]
  arm: string
  lit: string[]
  shadow: string
  near: boolean
  y: number
}

export interface Circle {
  seated: Seat[]
  empty: string[]
  flameScale: number
  embers: number
}

const n = (v: number): string => v.toFixed(1)
const at = (shape: Shape, x: number, y: number, scaleX = 1, scaleY = scaleX): string =>
  shape.map(([dx, dy]) => `${n(x + dx * scaleX)},${n(y + dy * scaleY)}`).join(' ')

const ring = (sides: number, rx: number, ry: number): Shape =>
  Array.from({ length: sides }, (_, i) => {
    const angle = (2 * Math.PI * i) / sides

    return [rx * Math.cos(angle), ry * Math.sin(angle)] as const
  })

const poseFrom = (offset: number, speaks: boolean): Figure => {
  if (offset < 75) return back

  if (offset < 125) return side

  return speaks ? speaking : facing
}

const placeOf = (i: number, all: number) => {
  const turn = (360 / all) * i
  const left = turn < 180
  const offset = left ? turn : 360 - turn
  const angle = ((offset - 9 * Math.sin((offset * Math.PI) / 180)) * Math.PI) / 180
  const spread = RADIUS.x + Math.max(0, all - PLACES) * 6
  const x = FIRE.x + (left ? -1 : 1) * spread * Math.sin(angle)
  const y = FIRE.y + RADIUS.y * Math.cos(angle)
  const scale = Math.min(1, 0.3 + 5.2 / all) * (0.98 + 0.26 * (Math.cos(angle) + 1))

  return { x, y, scale, offset, left }
}

type Place = ReturnType<typeof placeOf>

const shadowOf = ({ x, y, scale }: Place): string => {
  const dx = x - FIRE.x
  const dy = (y - FIRE.y) * 2
  const length = Math.hypot(dx, dy) || 1
  const reach = 120 * scale

  return `${n(x - 46 * scale)},${n(y)} ${n(x + 46 * scale)},${n(y)} ${n(x + (dx / length) * reach + 26 * scale)},${n(y + (dy / length) * reach * 0.24)} ${n(x + (dx / length) * reach - 26 * scale)},${n(y + (dy / length) * reach * 0.24)}`
}

const seatOf = (place: Place, speaks: boolean): Seat => {
  const pose = poseFrom(place.offset, speaks)
  const draw = (shape: Shape) => at(shape, place.x, place.y, place.left ? place.scale : -place.scale, place.scale)

  return { body: pose.body.map(draw), arm: pose.arm ? draw(pose.arm) : '', lit: pose.lit.map(draw), shadow: shadowOf(place), near: pose === back, y: place.y }
}

export const circleOf = (places = PLACES, taken = PLACES - 1): Circle => {
  const all = Math.min(Math.max(Math.round(places), 4), 14)
  const others = all - 1
  const held = Math.min(Math.max(Math.round(taken), 0), others)
  const men: Place[] = []
  const empty: string[] = []

  for (let i = 1; i < all; i++) {
    const place = placeOf(i, all)

    if (Math.floor((i * held) / others) === Math.floor(((i - 1) * held) / others)) {
      empty.push(at(ring(8, 34, 8), place.x, place.y, place.scale))
    } else {
      men.push(place)
    }
  }

  const speaker = men.reduce<Place | null>((far, man) => (!man.left && man.offset > 125 && (!far || man.offset < far.offset) ? man : far), null)
  const fill = held / others

  return {
    seated: men.map((man) => seatOf(man, man === speaker)).sort((a, b) => a.y - b.y),
    empty,
    flameScale: Math.round((0.75 + 0.35 * fill) * 100) / 100,
    embers: 4 + Math.round(8 * fill),
  }
}

export const freeSeat = at(ring(8, 48, 11), FIRE.x, 478)

export const hills = [
  '0,300 90,286 210,292 330,270 470,288 600,276 760,290 880,272 1010,284 1140,262 1290,282 1440,270 1440,520 0,520',
  '0,322 140,308 300,316 460,304 640,314 820,306 1000,314 1180,300 1330,310 1440,302 1440,520 0,520',
]

const spruce: Shape = [
  [0, -1],
  [0.13, -0.72],
  [0.08, -0.72],
  [0.2, -0.44],
  [0.13, -0.44],
  [0.28, -0.08],
  [0.03, -0.08],
  [0.03, 0],
  [-0.03, 0],
  [-0.03, -0.08],
  [-0.28, -0.08],
  [-0.13, -0.44],
  [-0.2, -0.44],
  [-0.08, -0.72],
  [-0.13, -0.72],
]

export const trees = [
  [38, 190],
  [104, 140],
  [158, 92],
  [200, 66],
  [1408, 210],
  [1340, 150],
  [1284, 104],
  [1236, 74],
  [1200, 52],
].map(([x, height]) => at(spruce, x, 344 + height * 0.08, height))

export const field = '0,340 1440,336 1440,520 0,520'
export const soil = '0,498 1440,490 1440,521 0,521'
export const light = [at(ring(8, 560, 78), 720, 418), at(ring(8, 400, 56), 720, 416), at(ring(8, 210, 32), 720, 414)]

const pebble: Shape = [
  [-13, 5],
  [-8, -8],
  [7, -9],
  [14, 2],
  [4, 8],
]

export const stones = ring(8, 78, 17).map(([dx, dy]) => at(pebble, FIRE.x + dx, FIRE.y + 4 + dy))
export const logs = ['656,418 780,400 785,411 661,429', '661,400 784,418 779,429 656,411']

export const flames = {
  outer: at(
    [
      [-50, 0],
      [-44, -40],
      [-30, -24],
      [-25, -74],
      [-9, -50],
      [3, -132],
      [22, -68],
      [32, -88],
      [38, -36],
      [48, -54],
      [48, 0],
    ],
    FIRE.x,
    FIRE.y,
  ),
  inner: at(
    [
      [-35, 0],
      [-28, -36],
      [-16, -24],
      [-6, -92],
      [10, -48],
      [19, -66],
      [29, -26],
      [35, 0],
    ],
    FIRE.x,
    FIRE.y,
  ),
  warm: at(
    [
      [-20, 0],
      [-14, -28],
      [-6, -18],
      [2, -62],
      [13, -30],
      [21, 0],
    ],
    FIRE.x,
    FIRE.y,
  ),
  core: at(
    [
      [-9, 0],
      [-1, -32],
      [10, 0],
    ],
    FIRE.x,
    FIRE.y,
  ),
}

export const smoke = ['716,258 730,244 738,262 724,274', '702,250 714,234 722,254 710,264', '728,254 742,240 746,258 734,270']

export const stars = [
  [30, -420],
  [52, -250],
  [24, -90],
  [48, 60],
  [1396, -440],
  [1420, -290],
  [1392, -140],
  [1416, 10],
  [262, 214],
  [352, 190],
  [448, 226],
  [930, 150],
  [1010, 226],
  [1064, 128],
  [1128, 196],
  [1204, 150],
].map(([x, y], i) => at(ring(4, 1, 1), x, y, i % 3 ? 2.5 : 4))

const NEW_MOON = Date.UTC(2000, 0, 6, 18, 14)
const SYNODIC_MONTH = 29.530588853

export const moonPhase = (now: Date): number => {
  const days = (now.getTime() - NEW_MOON) / 86_400_000
  const phase = (days / SYNODIC_MONTH) % 1

  return phase < 0 ? phase + 1 : phase
}

export const moonPath = (now: Date): string => {
  const { x, y, r } = disc
  const phase = moonPhase(now)
  const rx = r * Math.abs(Math.cos(2 * Math.PI * phase))
  const outer = phase < 0.5 ? 1 : 0
  const inner = phase < 0.25 || (phase >= 0.5 && phase < 0.75) ? 0 : 1

  return `M${n(x)},${n(y - r)} A${n(r)},${n(r)} 0 0 ${outer} ${n(x)},${n(y + r)} A${n(rx)},${n(r)} 0 0 ${inner} ${n(x)},${n(y - r)} Z`
}

const CENTER = 110
const RADIUS = 72
const men = Array.from({ length: 7 }, (_, i) => Math.PI / 2 + (2 * Math.PI * i) / 7)

const on = (angle: number, radius: number): [number, number] => [
  Math.round((CENTER + radius * Math.cos(angle)) * 10) / 10,
  Math.round((CENTER + radius * Math.sin(angle)) * 10) / 10,
]

const arc = (from: number, to: number, radius: number): string => {
  const [x1, y1] = on(from, radius)
  const [x2, y2] = on(to, radius)

  return `M${x1},${y1} A${radius},${radius} 0 ${to - from > Math.PI ? 1 : 0} 1 ${x2},${y2}`
}

const [guest, second] = men
const speaker = men[2]
const lineEnd = guest + 2 * Math.PI - 0.62
const [tipX, tipY] = on(lineEnd, 98)
const tipTurn = (lineEnd * 180) / Math.PI + 90

function Man({ angle, radius = RADIUS, speaks = false }: { angle: number; radius?: number; speaks?: boolean }) {
  const [x, y] = on(angle, radius)

  return <circle cx={x} cy={y} r={speaks ? 16 : 13} class={speaks ? 'fill-accent' : 'fill-fg'} />
}

function Arriving() {
  return (
    <>
      {men.map((angle, i) => {
        const late = i === 1 || i === 6
        const [x1, y1] = on(angle, 124)
        const [x2, y2] = on(angle, 90)

        return late ? (
          <>
            <path d={`M${x1},${y1} L${x2},${y2}`} class="fill-none stroke-fg" stroke-width="4" stroke-dasharray="6 5" />
            <circle cx={on(angle, RADIUS)[0]} cy={on(angle, RADIUS)[1]} r="11.5" class="fill-none stroke-fg" stroke-width="3" />
          </>
        ) : (
          <Man angle={angle} speaks={i === 0} />
        )
      })}
    </>
  )
}

function FirstRound() {
  return (
    <>
      <path d={arc(guest + 0.35, lineEnd, 98)} class="fill-none stroke-accent" stroke-width="5" />
      <polygon points="0,-10 17,0 0,10" class="fill-accent" transform={`translate(${tipX} ${tipY}) rotate(${tipTurn})`} />
      {men.map((angle) => (
        <Man angle={angle} speaks={angle === second} />
      ))}
    </>
  )
}

function OneTopic() {
  const [x, y] = on(speaker, RADIUS)

  return (
    <>
      <clipPath id="im-kreis">
        <circle cx={CENTER} cy={CENTER} r={RADIUS} />
      </clipPath>
      <g clip-path="url(#im-kreis)" class="fill-none stroke-accent" stroke-width="4">
        {[32, 52, 72, 92].map((r) => (
          <circle cx={x} cy={y} r={r} />
        ))}
      </g>
      {men.map((angle) => (
        <Man angle={angle} speaks={angle === speaker} />
      ))}
    </>
  )
}

function LastRound() {
  return (
    <>
      <circle cx={CENTER} cy={CENTER} r={RADIUS} class="fill-none stroke-accent" stroke-width="7" />
      {men.map((angle) => (
        <Man angle={angle} />
      ))}
    </>
  )
}

const drawings = { arriving: Arriving, round: FirstRound, topic: OneTopic, closing: LastRound }

export type Step = keyof typeof drawings

export default function StepDiagram({ step, class: className }: { step: Step; class?: string }) {
  const Drawing = drawings[step]

  return (
    <svg viewBox="4 4 212 212" aria-hidden="true" class={className}>
      <Drawing />
      <polygon points="96,122 100,100 106,108 112,88 118,106 122,100 126,122" class="fill-accent stroke-surface stroke-[12] [paint-order:stroke]" />
    </svg>
  )
}

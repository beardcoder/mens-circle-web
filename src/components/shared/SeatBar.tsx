import { cx } from '@lib/ui'

type Seats = { total: number; free: number } | null

export const freeSeatLabel = (free: number): string => {
  if (free <= 0) return 'Ausgebucht'

  return free === 1 ? 'Noch 1 Platz frei' : `Noch ${free} Plätze frei`
}

export const seatFill = (seats: Seats): number | null => {
  if (!seats || seats.total < 1) return null

  const free = Math.min(Math.max(seats.free, 0), seats.total)

  return (seats.total - free) / seats.total
}

export const seatSlots = (seats: Seats): boolean[] | null => {
  const fill = seatFill(seats)

  if (fill === null || !seats) return null

  const total = Math.min(seats.total, 24)
  const taken = Math.round(fill * total)

  return Array.from({ length: total }, (_, i) => i < taken)
}

const man = [
  '8,106 3,98 14,89 27,86 31,79 26,68 23,56 28,46 39,40 50,37 62,37 73,40 84,46 89,56 86,68 81,79 85,86 98,89 109,98 104,106',
  '47,26 45,15 50,5 56,3 62,5 67,15 65,26 60,36 52,36',
]

interface Props {
  seats: Seats
  text: string
  taking?: boolean
  class?: string
}

export default function SeatBar({ seats, text, taking = false, class: className }: Props) {
  const slots = seatSlots(seats)
  const after = taking && seats ? seatSlots({ ...seats, free: seats.free - 1 }) : slots

  return (
    <div class={cx('grid gap-3', className)}>
      {slots && (
        <span aria-hidden="true" class="flex gap-1 md:gap-1.5">
          {slots.map((taken, i) => (
            <svg
              viewBox="0 0 112 109"
              data-seat={taken ? 'taken' : after?.[i] ? 'taking' : 'free'}
              class="min-w-0 max-w-14 flex-1 overflow-visible fill-none stroke-accent stroke-2 data-[seat=taken]:fill-fg data-[seat=taken]:stroke-fg data-[seat=taking]:fill-fg data-[seat=taking]:stroke-fg"
            >
              {man.map((points) => (
                <polygon points={points} vector-effect="non-scaling-stroke" />
              ))}
            </svg>
          ))}
        </span>
      )}
      <p data-seat-text class="text-md font-bold text-fg">
        {text}
      </p>
    </div>
  )
}

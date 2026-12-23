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
        <span aria-hidden="true" class="flex gap-1.5">
          {slots.map((taken, i) => (
            <span
              data-seat={taken ? 'taken' : after?.[i] ? 'taking' : 'free'}
              class="h-7 min-w-2 flex-1 border-2 border-accent data-[seat=taken]:border-fg data-[seat=taken]:bg-fg data-[seat=taking]:border-fg data-[seat=taking]:bg-fg"
            />
          ))}
        </span>
      )}
      <p data-seat-text class="text-md font-bold text-fg">
        {text}
      </p>
    </div>
  )
}

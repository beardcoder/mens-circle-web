/**
 * The seat bar: every chair of an evening as a slot in one row, the taken ones filled
 * in the text colour, the free ones outlined in the ember, and under it how many are
 * free, in words. The row repeats the words in a shape (`aria-hidden`). The moment
 * someone joins (`taking`, EventSignUp) the next slot fills in (`data-seat='taking'`,
 * global.css).
 */
import { cx } from '@lib/ui'

type Seats = { total: number; free: number } | null

export const freeSeatLabel = (free: number): string => {
  if (free <= 0) return 'Ausgebucht'

  return free === 1 ? 'Noch 1 Platz frei' : `Noch ${free} Plätze frei`
}

/** Taken seats as a share of all seats (0–1), or `null` when there is nothing to show (a past evening, no seats). */
export const seatFill = (seats: Seats): number | null => {
  if (!seats || seats.total < 1) return null

  const free = Math.min(Math.max(seats.free, 0), seats.total)

  return (seats.total - free) / seats.total
}

/**
 * The chairs of an evening as a row of slots: `true` for a taken chair, taken ones
 * first. Above 24 chairs each slot stands for a share of the group. `null` when there
 * is nothing to show.
 */
export const seatSlots = (seats: Seats): boolean[] | null => {
  const fill = seatFill(seats)

  if (fill === null || !seats) return null

  const total = Math.min(seats.total, 24)
  const taken = Math.round(fill * total)

  return Array.from({ length: total }, (_, i) => i < taken)
}

interface Props {
  seats: Seats
  /** "Noch 3 Plätze frei", "Ausgebucht". */
  text: string
  /** One more chair is being taken: a sign-up has just gone through. */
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

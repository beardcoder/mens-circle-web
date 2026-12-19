/**
 * The seat bar: every chair of an evening as a slot in one row, the taken ones
 * filled in the text colour, the free ones outlined in the ember, and under it how
 * many are free, in words. The row repeats the words in a shape (`aria-hidden`).
 * After a registration the next free slot fills (`data-seat='taking'`,
 * EventRegister.client.ts; global.css).
 */
import { seatSlots } from '@features/events/seats'
import { cx } from '@lib/jsx'

interface Props {
  seats: { total: number; free: number } | null
  /** "Noch 3 Plätze frei", "Ausgebucht". */
  text: string
  /** The registration keeps the count on the element for its script. */
  live?: boolean
  class?: string
}

export default function SeatBar({ seats, text, live = false, class: className }: Props) {
  const slots = seatSlots(seats)

  return (
    <div data-seats data-free={live ? seats?.free : undefined} data-total={live ? seats?.total : undefined} class={cx('grid gap-3', className)}>
      {slots && (
        <span aria-hidden="true" class="flex gap-1.5">
          {slots.map((taken) => (
            <span
              data-seat={taken ? 'taken' : 'free'}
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

/**
 * How full the circle is, for the seat bar under a date and in the
 * registration panel. Shared by server and client markup, so it imports nothing.
 */

export const freeSeatLabel = (free: number): string => {
  if (free <= 0) return 'Ausgebucht'
  return free === 1 ? 'Noch 1 Platz frei' : `Noch ${free} Plätze frei`
}

/** Taken seats as a share of all seats (0–1), or `null` when there is nothing to show (a past evening, no seats). */
export const seatFill = (seats: { total: number; free: number } | null): number | null => {
  if (!seats || seats.total < 1) return null

  const free = Math.min(Math.max(seats.free, 0), seats.total)

  return (seats.total - free) / seats.total
}

/**
 * The chairs of an evening as a row of slots (the seat bar): `true` for a taken
 * chair, taken ones first. Above 24 chairs each slot stands for a share of the
 * group. `null` when there is nothing to show.
 */
export const seatSlots = (seats: { total: number; free: number } | null): boolean[] | null => {
  const fill = seatFill(seats)

  if (fill === null || !seats) return null

  const total = Math.min(seats.total, 24)
  const taken = Math.round(fill * total)

  return Array.from({ length: total }, (_, i) => i < taken)
}

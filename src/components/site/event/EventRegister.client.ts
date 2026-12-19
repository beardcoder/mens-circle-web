/** Behaviour of EventRegister.tsx; runs on every page (src/client/site.ts). */
import { freeSeatLabel, seatSlots } from '@features/events/seats'
import { enhanceForms } from '@lib/form'

enhanceForms('register')

/**
 * The moment someone has joined: his chair is taken. The next free slot of the
 * panel's seat bar fills in and the count follows; the next page load shows the
 * server's count anyway.
 */
function takeSeat(panel: HTMLElement): void {
  const bar = panel.querySelector<HTMLElement>('[data-seats]')
  const line = bar?.querySelector<HTMLElement>('[data-seat-text]')

  if (!bar || !line) return

  const free = Math.max(0, Number(bar.dataset.free) - 1)

  bar.dataset.free = String(free)
  line.textContent = freeSeatLabel(free)

  // Above 24 seats each slot stands for a share of the group.
  const nextTaken = seatSlots({ total: Number(bar.dataset.total), free })?.filter(Boolean).length ?? 0
  const taken = bar.querySelectorAll('[data-seat="taken"]').length
  const slot = bar.querySelector<HTMLElement>('[data-seat="free"]')

  if (!slot || nextTaken <= taken) return

  slot.dataset.seat = 'taking'
}

const panel = document.querySelector<HTMLElement>('#anmeldung')

panel?.addEventListener('form:success', () => takeSeat(panel))

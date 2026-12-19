/** Behaviour of EventDock.tsx; runs on every page (src/client/site.ts). */

/**
 * The dock follows the title under the bar. Where the browser has scroll-driven
 * animations the title's view timeline moves it (global.css, "Motion: scroll"): it
 * slides in as the title leaves and out as it returns, with no script. Elsewhere,
 * and under reduced motion, one observer on the title sets an attribute and CSS
 * shows or hides the dock. No layout reads, no copies.
 */
function initEventDock(): void {
  const dock = document.querySelector<HTMLElement>('[data-event-dock]')
  const title = document.querySelector<HTMLElement>('[data-event-title]')

  if (!dock || !title) return

  dock.hidden = false

  const header = document.getElementById('header')

  // The same threshold drives the mobile header and the desktop dock's CSS fallback.
  new IntersectionObserver(
    ([entry]) => {
      if (!entry) return

      const passed = !entry.isIntersecting && entry.boundingClientRect.bottom <= (entry.rootBounds?.top ?? 0)

      header?.toggleAttribute('data-event-visible', passed)
      dock.toggleAttribute('data-visible', passed)
    },
    { rootMargin: '-72px 0px 0px 0px' },
  ).observe(title)
}

initEventDock()

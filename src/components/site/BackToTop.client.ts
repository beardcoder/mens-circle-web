/** Behaviour of BackToTop.tsx; runs on every page (src/client/site.ts). */

function initBackToTop(): void {
  const link = document.querySelector<HTMLAnchorElement>('[data-scroll-top]')

  if (!link) return

  link.addEventListener('click', (event) => {
    event.preventDefault()
    const behavior = matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth'

    window.scrollTo({ top: 0, behavior })
    document.getElementById('top')?.focus({ preventScroll: true })
  })

  // Watched, not measured: reading the scroll position could force a layout.
  const sentinel = document.querySelector('[data-top-sentinel]')

  if (sentinel) {
    new IntersectionObserver(([entry]) => {
      link.toggleAttribute('data-visible', !entry.isIntersecting && entry.boundingClientRect.top < 0)
    }).observe(sentinel)
  }
}

initBackToTop()

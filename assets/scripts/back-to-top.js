/** The way back to the top (views/chrome.rs, `back_to_top`). */
const link = document.querySelector('[data-scroll-top]')

if (link) {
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

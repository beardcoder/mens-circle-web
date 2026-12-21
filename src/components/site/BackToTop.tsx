/**
 * The way back to the top, a client component. Four fifths of a screen down the page
 * sits a marker: once it has scrolled past, the link shows (watched, not measured:
 * reading the scroll position could force a layout). Desktop only: on phones the bottom
 * bar is enough, and a tap on the status bar scrolls to the top.
 */
import { useEffect, useRef, useState } from 'hono/jsx'

import Icon from '@components/shared/Icon'
import { island } from '@components/shared/island'

function BackToTop() {
  const marker = useRef<HTMLSpanElement>(null)
  const [visible, setVisible] = useState(false)

  useEffect(() => {
    const observer = new IntersectionObserver(([entry]) => setVisible(!!entry && !entry.isIntersecting && entry.boundingClientRect.top < 0))

    if (marker.current) observer.observe(marker.current)

    return () => observer.disconnect()
  }, [])

  const toTop = (event: Event): void => {
    event.preventDefault()
    window.scrollTo({ top: 0, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth' })
    document.getElementById('top')?.focus({ preventScroll: true })
  }

  return (
    <>
      <span ref={marker} aria-hidden="true" class="pointer-events-none absolute top-[80svh] left-0 size-px"></span>
      <a
        href="#top"
        data-visible={visible || undefined}
        aria-label="Nach oben scrollen"
        title="Nach oben"
        onClick={toTop}
        class="invisible fixed right-4 bottom-4 z-30 grid size-12 place-items-center cut bg-accent text-on-accent opacity-0 transition-[background-color,translate,scale,opacity,visibility] duration-180 data-[visible]:visible data-[visible]:opacity-100 hover:-translate-y-0.5 hover:bg-accent-strong active:scale-95 motion-reduce:hover:translate-y-0 print:hidden max-lg:hidden lg:right-6 lg:bottom-6"
      >
        <Icon name="chevron-up" class="size-4.5" />
      </a>
    </>
  )
}

export default island('BackToTop', BackToTop)

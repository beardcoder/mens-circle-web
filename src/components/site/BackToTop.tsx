import { ChevronUp } from '../../icons'

/** The way back to the top; its behaviour is in `BackToTop.client.ts`. */
export default function BackToTop() {
  return (
    <>
      {/* Four fifths of a screen down the page: once it has scrolled past, the link shows.
          Desktop only: on phones the bottom bar is enough, and a tap on the status bar
          scrolls to the top. */}
      <span data-top-sentinel aria-hidden="true" class="pointer-events-none absolute top-[80svh] left-0 size-px"></span>
      <a
        href="#top"
        data-scroll-top
        aria-label="Nach oben scrollen"
        title="Nach oben"
        class="invisible fixed right-4 bottom-4 z-30 grid size-12 place-items-center cut bg-accent text-on-accent opacity-0 transition-[background-color,translate,scale,opacity,visibility] duration-180 data-[visible]:visible data-[visible]:opacity-100 hover:-translate-y-0.5 hover:bg-accent-strong active:scale-95 motion-reduce:hover:translate-y-0 print:hidden max-lg:hidden lg:right-6 lg:bottom-6"
      >
        <ChevronUp aria-hidden="true" class="size-4.5" />
      </a>
    </>
  )
}

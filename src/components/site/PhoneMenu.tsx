/**
 * The menu button and the phone menu, a client component in the header's bar. The menu
 * is a native modal `<dialog>`: `showModal()` gives the focus trap, Escape and the
 * return of the focus to the button. Opening focuses the dialog itself, not its first
 * link, so no ring lands on the mark; Tab moves on from there. It opens as a circle
 * from the button (`--nav-origin`) and its links rise in; under reduced motion it
 * fades. A link to a place on this page closes the menu first, then scrolls there (the
 * CSS scroll padding clears the bar).
 */
import { useEffect, useRef, useState } from 'hono/jsx'
import { button, cx } from '@lib/ui'

import Container from '@components/shared/Container'
import Icon from '@components/shared/Icon'
import { island } from '@components/shared/island'
import Lockup from '@components/site/brand/Lockup'
import ModeToggle from '@components/site/ModeToggle'

interface Props {
  links: Array<{ url: string; label: string; umamiTarget: string; current: boolean }>
  cta: { url: string; label: string; current: boolean }
  /** The word mark stands the same in the bar and in the open menu. */
  stack: 'event' | 'site'
}

/** The word mark's link, the same in the bar and in the menu. */
export const markLink = 'flex min-h-11 min-w-0 items-center text-[1.35rem] leading-none md:text-[1.6rem]'

/** What you press is square, with a 2px edge. */
const squareButton =
  'inline-flex min-h-11 items-center justify-center gap-2 border-2 border-current px-4 text-base font-bold transition-colors duration-150 ease-out hover:bg-fg hover:text-surface'

/** Smooth scrolling, unless the reader asked for reduced motion. */
const scrollBehavior = (): ScrollBehavior => (matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth')

/** A link's fragment when it targets the current page, else `null`. */
const samePageHash = (link: HTMLAnchorElement): string | null => {
  const url = new URL(link.href, location.href)
  const samePage = url.origin === location.origin && url.pathname === location.pathname

  return samePage && url.hash.length > 1 ? url.hash : null
}

function PhoneMenu({ links, cta, stack }: Props) {
  const menu = useRef<HTMLDialogElement>(null)
  const [open, setOpen] = useState(false)

  // A hidden modal still makes the document inert: it closes when the desktop navigation takes over.
  useEffect(() => {
    const wide = matchMedia('(min-width: 68.75rem)')
    const close = (change: MediaQueryListEvent): void => {
      if (change.matches) menu.current?.close()
    }

    wide.addEventListener('change', close)

    return () => wide.removeEventListener('change', close)
  }, [])

  useEffect(() => {
    document.documentElement.toggleAttribute('data-menu-open', open)
  }, [open])

  const show = (click: Event): void => {
    const dialog = menu.current
    const { left, top, width, height } = (click.currentTarget as HTMLElement).getBoundingClientRect()

    if (!dialog) return

    dialog.style.setProperty('--nav-origin', `${left + width / 2}px ${top + height / 2}px`)
    dialog.showModal()
    setOpen(true)
    // `showModal()` focuses the first link, the mark, and Safari rings it even after a
    // tap: the dialog itself takes the focus, Tab moves on from there.
    dialog.focus()
  }

  const follow = (click: Event): void => {
    const hash = samePageHash(click.currentTarget as HTMLAnchorElement)

    if (hash === null) return

    click.preventDefault()
    menu.current?.close()
    const target = document.getElementById(decodeURIComponent(hash.slice(1)))

    if (target) {
      if (!target.hasAttribute('tabindex')) target.setAttribute('tabindex', '-1')

      target.focus({ preventScroll: true })
      target.scrollIntoView({ behavior: scrollBehavior() })
    }

    history.pushState(null, '', hash)
  }

  return (
    <>
      <button
        type="button"
        data-nav-open
        aria-controls="nav"
        aria-haspopup="dialog"
        aria-expanded={open ? 'true' : 'false'}
        onClick={show}
        class={cx(squareButton, 'nav:hidden max-sm:size-11 max-sm:p-0')}
      >
        <Icon name="menu" class="size-5" />
        <span class="max-sm:sr-only">Menü</span>
      </button>

      {/* The content links, the action, then the display option. */}
      <dialog
        ref={menu}
        id="nav"
        aria-label="Menü"
        tabindex={-1}
        onClose={() => setOpen(false)}
        class={cx(
          'group/menu surface-dark m-0 h-dvh max-h-none w-full max-w-none overflow-y-auto overscroll-contain p-0 outline-none backdrop:bg-transparent nav:hidden',
          '[--nav-origin:100%_0]',
          'motion-safe:[clip-path:circle(0_at_var(--nav-origin))] motion-safe:transition-[clip-path,display,overlay] motion-safe:transition-discrete motion-safe:duration-[560ms] motion-safe:ease-in-out',
          'motion-safe:open:[clip-path:circle(150vmax_at_var(--nav-origin))] motion-safe:starting:open:[clip-path:circle(0_at_var(--nav-origin))]',
          'motion-reduce:opacity-0 motion-reduce:transition-[opacity,display,overlay] motion-reduce:transition-discrete motion-reduce:open:opacity-100 motion-reduce:starting:open:opacity-0',
        )}
      >
        {/* The line sits on a pseudo-element: a border would take a pixel from the bar's height
            and lift the mark and the word mark by half of it as the menu opens. */}
        <Container class="relative flex h-header items-center gap-4 after:pointer-events-none after:absolute after:inset-x-0 after:bottom-0 after:border-b-2 after:border-line-bold">
          {/* The bar's own sizes and lines: the word mark must not change as the menu opens over it. */}
          <a href="/" class={markLink} onClick={follow}>
            <Lockup stack={stack} />
          </a>
          <button type="button" onClick={() => menu.current?.close()} class={cx(squareButton, 'ml-auto')}>
            <Icon name="close" class="size-5" />
            <span>Schließen</span>
          </button>
        </Container>
        <Container class="grid gap-8 py-8">
          <nav aria-label="Hauptnavigation">
            <ul role="list" class="grid border-t-2 border-line-bold">
              {links.map((link, i) => (
                <li class="border-b-2 border-line-bold" style={`--i: ${i}`}>
                  <a
                    href={link.url}
                    aria-current={link.current ? 'page' : undefined}
                    data-umami-event="nav-click"
                    data-umami-event-target={link.umamiTarget}
                    onClick={follow}
                    class="group/link flex min-h-16 items-center justify-between font-display text-sub font-extrabold transition-colors duration-180 hover:text-accent group-open/menu:animate-rise group-open/menu:[animation-delay:calc(180ms+var(--i)*60ms)] aria-[current=page]:text-accent"
                  >
                    {link.label}
                    <Icon name="arrow" class="size-5 text-accent transition-transform duration-180 group-hover/link:translate-x-1" />
                  </a>
                </li>
              ))}
            </ul>
          </nav>
          <a
            href={cta.url}
            aria-current={cta.current ? 'page' : undefined}
            data-umami-event="cta-click"
            data-umami-event-location="menu"
            onClick={follow}
            class={button({ variant: 'primary', size: 'lg', block: true })}
          >
            {cta.label}
          </a>
          <ModeToggle class="justify-self-start" />
        </Container>
      </dialog>
    </>
  )
}

export default island('PhoneMenu', PhoneMenu)

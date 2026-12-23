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
  stack: 'event' | 'site'
}

export const markLink = 'flex min-h-11 min-w-0 items-center text-[1.35rem] leading-none md:text-[1.6rem]'

const squareButton =
  'inline-flex min-h-11 items-center justify-center gap-2 border-2 border-current px-4 text-base font-bold transition-colors duration-150 ease-out hover:bg-fg hover:text-surface'

const samePageHash = (link: HTMLAnchorElement): string | null => {
  const url = new URL(link.href, location.href)
  const samePage = url.origin === location.origin && url.pathname === location.pathname

  return samePage && url.hash.length > 1 ? url.hash : null
}

function PhoneMenu({ links, cta, stack }: Props) {
  const menu = useRef<HTMLDialogElement>(null)
  const [open, setOpen] = useState(false)

  useEffect(() => {
    const wide = matchMedia('(min-width: 68.75rem)')
    const close = (change: MediaQueryListEvent): void => {
      if (change.matches) menu.current?.close()
    }

    wide.addEventListener('change', close)

    return () => wide.removeEventListener('change', close)
  }, [])

  const markOpen = (value: boolean): void => {
    setOpen(value)
    document.documentElement.toggleAttribute('data-menu-open', value)
  }

  const show = (click: Event): void => {
    const dialog = menu.current
    const { left, top, width, height } = (click.currentTarget as HTMLElement).getBoundingClientRect()

    if (!dialog) return

    dialog.style.setProperty('--nav-origin', `${left + width / 2}px ${top + height / 2}px`)
    dialog.showModal()
    markOpen(true)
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
      target.scrollIntoView()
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

      <dialog
        ref={menu}
        id="nav"
        aria-label="Menü"
        tabindex={-1}
        onClose={() => markOpen(false)}
        class={cx(
          'group/menu surface-dark m-0 h-dvh max-h-none w-full max-w-none overflow-y-auto overscroll-contain p-0 outline-none backdrop:bg-transparent nav:hidden',
          '[--nav-origin:100%_0]',
          'motion-safe:[clip-path:circle(0_at_var(--nav-origin))] motion-safe:transition-[clip-path,display,overlay] motion-safe:transition-discrete motion-safe:duration-[560ms] motion-safe:ease-in-out',
          'motion-safe:open:[clip-path:circle(150vmax_at_var(--nav-origin))] motion-safe:starting:open:[clip-path:circle(0_at_var(--nav-origin))]',
          'motion-reduce:opacity-0 motion-reduce:transition-[opacity,display,overlay] motion-reduce:transition-discrete motion-reduce:open:opacity-100 motion-reduce:starting:open:opacity-0',
        )}
      >
        <Container class="relative flex h-header items-center gap-4 after:pointer-events-none after:absolute after:inset-x-0 after:bottom-0 after:border-b-2 after:border-line-bold">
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

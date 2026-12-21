import { raw } from 'hono/html'
import { currentPage } from '@lib/page'
import nav from '@data/navigation.json'
import site from '@data/site.json'
import { button, cx } from '@lib/ui'

import Container from '@components/shared/Container'
import Lockup from '@components/site/brand/Lockup'
import ModeToggle from '@components/site/ModeToggle'

import { Arrow, Close, Menu } from '../../icons'

/**
 * The bar, 72px: the word mark on the left; from `nav` (1100px) the content links
 * and the one filled action on the right, below that the action and a menu
 * button. It stands on the page's stone with a thick rule under it. The phone menu is
 * a native modal `<dialog>`: Escape closes it, the focus returns to the button.
 * Opening focuses the dialog itself, not its first link, so no ring lands on the
 * mark; Tab moves on from there. Its behaviour is in `Header.client.ts`.
 */
interface Props {
  eventTime?: { day: string; date: string; hours: string }
  action?: { href: string; label: string }
}

export type HeaderProps = Props

const markLink = 'flex min-h-11 min-w-0 items-center text-[1.35rem] leading-none md:text-[1.6rem]'

// A line slides in under a link from its start edge on hover and focus.
const linkClass =
  'inline-flex min-h-12 items-center px-3 text-base font-semibold underline-offset-[0.2em] hover:underline hover:decoration-2 aria-[current=page]:underline aria-[current=page]:decoration-accent aria-[current=page]:decoration-[3px]'

/** What you press is square, with a 2px edge. */
const squareButton =
  'inline-flex min-h-11 items-center justify-center gap-2 border-2 border-current px-4 text-base font-bold transition-colors duration-150 ease-out hover:bg-fg hover:text-surface'

/** Without a script the bar stands on its ground and the links sit in a row under it. */
const NOSCRIPT_STYLE = `
      #header {
        background: var(--color-ground);
        color: var(--color-fg);
      }
      [data-nav-open] {
        display: none;
      }
      @media (width < 68.75rem) {
        body {
          padding-top: 3.25rem;
        }
        html {
          scroll-padding-top: 9.25rem;
        }
      }
    `

export default function Header({ action, eventTime }: Props) {
  const { url } = currentPage()
  const links = nav.header.links
  const cta = action ? { url: action.href, label: action.label, umamiTarget: 'event-registration' } : nav.header.cta
  /** The word mark stands the same in the bar and in the open menu. */
  const stack = action ? 'event' : 'site'

  const isCurrentPage = (href: string): boolean => {
    const target = new URL(href, url)

    return !target.hash && (url.pathname === target.pathname || (target.pathname === '/event' && url.pathname.startsWith('/event/')))
  }

  return (
    <header
      id="header"
      data-site-header
      class={cx(
        'group/header fixed inset-x-0 top-0 z-40 h-header text-fg print:hidden',
        // The opaque ground keeps scrolled titles from showing through the wordmark.
        'before:pointer-events-none before:absolute before:inset-0 before:-z-10 before:border-b-2 before:border-line-bold before:bg-ground',
      )}
    >
      <Container class="flex h-full items-center gap-2 sm:gap-4 max-sm:group-data-[event-visible]/header:px-3">
        <a href="/" aria-label={`${site.siteName} – Startseite`} class={markLink}>
          <Lockup stack={stack} class="max-lg:group-data-[event-visible]/header:hidden" />
        </a>

        {eventTime && (
          <div class="hidden min-w-0 text-xs leading-tight max-lg:group-data-[event-visible]/header:grid">
            <time datetime={eventTime.day} class="font-semibold tabular-nums">
              {eventTime.date}
            </time>
            {eventTime.hours && <span class="whitespace-nowrap text-fg-muted tabular-nums">{eventTime.hours}</span>}
          </div>
        )}

        <nav aria-label="Hauptnavigation" class="ml-auto max-nav:hidden">
          <ul role="list" class="flex items-center gap-1">
            {links.map((link) => (
              <li>
                <a
                  href={link.url}
                  aria-current={isCurrentPage(link.url) ? 'page' : undefined}
                  data-nav-link
                  data-umami-event="nav-click"
                  data-umami-event-target={link.umamiTarget}
                  class={linkClass}
                >
                  {link.label}
                </a>
              </li>
            ))}
          </ul>
        </nav>

        <a
          href={cta.url}
          aria-current={isCurrentPage(cta.url) ? 'page' : undefined}
          data-umami-event="cta-click"
          data-umami-event-location="header"
          data-umami-event-target={cta.umamiTarget}
          class={cx(button({ variant: 'primary', size: 'sm' }), 'max-nav:ml-auto')}
        >
          {cta.label}
        </a>

        <button
          type="button"
          data-nav-open
          aria-controls="nav"
          aria-haspopup="dialog"
          aria-expanded="false"
          class={cx(squareButton, 'nav:hidden max-sm:size-11 max-sm:p-0')}
        >
          <Menu aria-hidden="true" class="size-5" />
          <span class="max-sm:sr-only">Menü</span>
        </button>
      </Container>

      <noscript>
        <style>{raw(NOSCRIPT_STYLE)}</style>
        <nav aria-label="Seitennavigation" class="border-b border-line bg-ground px-gutter py-2 text-fg nav:hidden">
          <ul role="list" class="flex gap-4 overflow-x-auto">
            {links.map((link) => (
              <li class="shrink-0">
                <a href={link.url} class="inline-flex min-h-11 items-center text-base underline underline-offset-4">
                  {link.label}
                </a>
              </li>
            ))}
          </ul>
        </nav>
      </noscript>

      {/* The phone menu: the content links, the action, then the display option. It
          opens as a circle from the menu button (`--nav-origin`, set by
          Header.client.ts) and its links rise in; under reduced motion it fades. */}
      <dialog
        id="nav"
        aria-label="Menü"
        tabindex={-1}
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
          <a href="/" class={markLink} data-nav-link>
            <Lockup stack={stack} />
          </a>
          <button type="button" data-nav-close class={cx(squareButton, 'ml-auto')}>
            <Close aria-hidden="true" class="size-5" />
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
                    aria-current={isCurrentPage(link.url) ? 'page' : undefined}
                    data-nav-link
                    data-umami-event="nav-click"
                    data-umami-event-target={link.umamiTarget}
                    class="group/link flex min-h-16 items-center justify-between font-display text-sub font-extrabold transition-colors duration-180 hover:text-accent group-open/menu:animate-rise group-open/menu:[animation-delay:calc(180ms+var(--i)*60ms)] aria-[current=page]:text-accent"
                  >
                    {link.label}
                    <Arrow aria-hidden="true" class="size-5 text-accent transition-transform duration-180 group-hover/link:translate-x-1" />
                  </a>
                </li>
              ))}
            </ul>
          </nav>
          <a
            href={cta.url}
            aria-current={isCurrentPage(cta.url) ? 'page' : undefined}
            data-nav-link
            data-umami-event="cta-click"
            data-umami-event-location="menu"
            class={button({ variant: 'primary', size: 'lg', block: true })}
          >
            {cta.label}
          </a>
          <ModeToggle class="justify-self-start" />
        </Container>
      </dialog>
    </header>
  )
}

import { raw } from 'hono/html'
import { currentPage } from '@lib/page'
import nav from '@data/navigation.json'
import site from '@data/site.json'
import { button, cx } from '@lib/ui'

import Container from '@components/shared/Container'
import Lockup from '@components/site/brand/Lockup'
import PhoneMenu, { markLink } from '@components/site/PhoneMenu'

/**
 * The bar, 72px: the word mark on the left; from `nav` (1100px) the content links
 * and the one filled action on the right, below that the action and a menu
 * button. It stands on the page's stone with a thick rule under it. The menu button
 * and the phone menu are a client component (PhoneMenu).
 */
interface Props {
  eventTime?: { day: string; date: string; hours: string }
  action?: { href: string; label: string }
}

export type HeaderProps = Props

// A line slides in under a link from its start edge on hover and focus.
const linkClass =
  'inline-flex min-h-12 items-center px-3 text-base font-semibold underline-offset-[0.2em] hover:underline hover:decoration-2 aria-[current=page]:underline aria-[current=page]:decoration-accent aria-[current=page]:decoration-[3px]'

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

  const menuLinks = links.map((link) => ({ ...link, current: isCurrentPage(link.url) }))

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

        <PhoneMenu links={menuLinks} cta={{ url: cta.url, label: cta.label, current: isCurrentPage(cta.url) }} stack={stack} />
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
    </header>
  )
}

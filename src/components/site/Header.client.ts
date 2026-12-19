/** Behaviour of Header.tsx; runs on every page (src/client/site.ts): the phone menu, a modal `<dialog>`. */

/** Smooth scrolling, unless the reader asked for reduced motion. */
const scrollBehavior = (): ScrollBehavior => (matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth')

/** A link's fragment when it targets the current page, else `null`. */
const samePageHash = (link: HTMLAnchorElement): string | null => {
  const url = new URL(link.href, location.href)
  const samePage = url.origin === location.origin && url.pathname === location.pathname

  return samePage && url.hash.length > 1 ? url.hash : null
}

/**
 * The phone menu. `showModal()` gives the focus trap, Escape and the return of
 * the focus to the menu button; a link to a place on this page closes the menu
 * first, then scrolls there (the CSS scroll padding clears the bar). It opens
 * and closes as a circle from the menu button.
 */
const initMenu = (menu: HTMLDialogElement): void => {
  const openers = document.querySelectorAll<HTMLButtonElement>('[data-nav-open]')

  menu.addEventListener('close', () => {
    document.documentElement.removeAttribute('data-menu-open')
    openers.forEach((opener) => opener.setAttribute('aria-expanded', 'false'))
  })

  // A hidden modal still makes the document inert; close it when desktop navigation takes over.
  matchMedia('(min-width: 68.75rem)').addEventListener('change', (event) => {
    if (event.matches && menu.open) menu.close()
  })

  for (const opener of openers) {
    opener.addEventListener('click', () => {
      // The menu opens as a circle from the button's centre (`--nav-origin` in Header.tsx).
      const { left, top, width, height } = opener.getBoundingClientRect()

      menu.style.setProperty('--nav-origin', `${left + width / 2}px ${top + height / 2}px`)
      menu.showModal()
      document.documentElement.setAttribute('data-menu-open', '')
      opener.setAttribute('aria-expanded', 'true')
      // `showModal()` focuses the first link, the mark, and Safari rings it even
      // after a tap: the dialog itself takes the focus, Tab moves on from there.
      menu.focus()
    })
  }

  menu.querySelector('[data-nav-close]')?.addEventListener('click', () => menu.close())

  for (const link of menu.querySelectorAll<HTMLAnchorElement>('a[data-nav-link]')) {
    link.addEventListener('click', (event) => {
      const hash = samePageHash(link)

      if (hash === null) return

      event.preventDefault()
      menu.close()
      const target = document.getElementById(decodeURIComponent(hash.slice(1)))

      if (target) {
        if (!target.hasAttribute('tabindex')) target.setAttribute('tabindex', '-1')

        target.focus({ preventScroll: true })
      }

      target?.scrollIntoView({ behavior: scrollBehavior() })
      history.pushState(null, '', hash)
    })
  }
}

function initSiteHeader(): void {
  const menu = document.getElementById('nav')

  if (menu instanceof HTMLDialogElement) initMenu(menu)
}

initSiteHeader()

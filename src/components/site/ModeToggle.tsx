/**
 * The one display option: Auto (the system's setting), Hell or Dunkel, as three quiet
 * pressed-state buttons, in the footer and, on phones, at the end of the menu. A client
 * component; every instance shows the same choice. Hidden without the script, so
 * nothing looks clickable that is not.
 *
 * Day and night: `data-mode` on <html> is "light" | "dark" when pinned, absent for Auto
 * (the OS decides, live, through `light-dark()`). The boot script applies it before the
 * first paint; a choice here moves <html>, the browser chrome's colour and the pickers.
 */
import { useEffect, useSyncExternalStore } from 'hono/jsx'
import site from '@data/site.json'
import { cx } from '@lib/ui'

import Icon from '@components/shared/Icon'
import { inBrowser, island } from '@components/shared/island'

type Mode = 'light' | 'dark'
type Choice = Mode | 'auto'

const STORAGE_KEY = 'mc-appearance'

/** Mobile browser chrome colour per resolved mode (the page's ground). */
const THEME_COLOR: Record<Mode, string> = { light: site.themeColor, dark: site.themeColorDark }

const OPTIONS = [
  { mode: 'auto', label: 'Auto', icon: 'theme-auto', title: 'Wie das System' },
  { mode: 'light', label: 'Hell', icon: 'theme-light', title: 'Immer hell' },
  { mode: 'dark', label: 'Dunkel', icon: 'theme-dark', title: 'Immer dunkel' },
] as const

/** The mode the visitor pinned, or `null` for Auto. */
const storedMode = (): Mode | null => {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)

    return raw === 'light' || raw === 'dark' ? raw : null
  } catch {
    return null
  }
}

/** The choice every picker shows; without storage (private mode) it holds for this page. */
let choice: Choice = (inBrowser && storedMode()) || 'auto'
const listeners = new Set<() => void>()

const subscribe = (listener: () => void): (() => void) => {
  listeners.add(listener)

  return () => listeners.delete(listener)
}

/**
 * Puts the choice on <html> and the theme-color tags. At load the boot script has set the
 * same mode already, so <html> stays untouched (every write to it restyles the page).
 */
function apply(): void {
  const root = document.documentElement

  if (choice === 'auto') root.removeAttribute('data-mode')
  else if (root.dataset.mode !== choice) root.dataset.mode = choice

  // One tag per system scheme; pinned, both show the pinned ground.
  for (const meta of document.querySelectorAll<HTMLMetaElement>('meta[name="theme-color"]')) {
    meta.content = THEME_COLOR[choice === 'auto' ? (meta.media.includes('dark') ? 'dark' : 'light') : choice]
  }
}

function choose(next: Choice): void {
  try {
    if (next === 'auto') localStorage.removeItem(STORAGE_KEY)
    else localStorage.setItem(STORAGE_KEY, next)
  } catch {
    // Storage unavailable: the choice holds for this page only.
  }

  choice = next
  listeners.forEach((listener) => listener())

  // Day to night is the whole page changing colour at once: a same-document view
  // transition cross-fades it (the fade of a page change, global.css). Without the
  // API, and under reduced motion, it changes at once.
  if (document.startViewTransition && !matchMedia('(prefers-reduced-motion: reduce)').matches) document.startViewTransition(apply)
  else apply()
}

function ModeToggle({ class: className }: { class?: string }) {
  const chosen = useSyncExternalStore(
    subscribe,
    () => choice,
    () => 'auto' as Choice,
  )

  // The browser chrome's colour follows a pinned mode from the start.
  useEffect(apply, [])

  return (
    <div role="group" aria-label="Darstellung" hidden={!inBrowser} class={cx('flex w-fit items-center border-2 border-current text-base', className)}>
      {OPTIONS.map((option) => (
        <button
          type="button"
          data-mode-option={option.mode}
          aria-pressed={option.mode === chosen ? 'true' : 'false'}
          title={option.title}
          onClick={() => choose(option.mode)}
          class="inline-flex min-h-11 items-center gap-1.5 px-3 font-semibold text-fg transition-colors duration-150 ease-out hover:bg-fg/10 aria-pressed:bg-fg aria-pressed:text-surface"
        >
          <Icon name={option.icon} class="size-4" />
          {option.label}
        </button>
      ))}
    </div>
  )
}

export default island('ModeToggle', ModeToggle)

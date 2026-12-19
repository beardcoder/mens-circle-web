/** Behaviour of ModeToggle.tsx; runs on every page (src/client/site.ts). */
import site from '@data/site.json'

/**
 * Day and night: `data-mode` on <html> is "light" | "dark" when pinned, absent for
 * Auto (the OS decides, live, through `light-dark()`). The boot script applies it
 * before first paint; this keeps the pickers and the browser chrome colour in sync.
 */

type Mode = 'light' | 'dark'
type Choice = Mode | 'auto'

const STORAGE_KEY = 'mc-appearance'

/** Mobile browser chrome colour per resolved mode (the page's ground). */
const THEME_COLOR: Record<Mode, string> = { light: site.themeColor, dark: site.themeColorDark }

/** The mode the visitor pinned, or `null` for Auto. */
const storedMode = (): Mode | null => {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)

    return raw === 'light' || raw === 'dark' ? raw : null
  } catch {
    return null
  }
}

/**
 * Push the current mode onto <html>, the theme-color tags and the pickers. At load
 * the boot script has set the same mode already, so <html> stays untouched (every
 * write to it restyles the whole page).
 */
function apply(): void {
  const stored = storedMode()
  const root = document.documentElement

  if (stored === null) root.removeAttribute('data-mode')
  else if (root.dataset.mode !== stored) root.dataset.mode = stored

  // One tag per system scheme; pinned, both show the pinned ground.
  for (const meta of document.querySelectorAll<HTMLMetaElement>('meta[name="theme-color"]')) {
    const scheme: Mode = meta.media.includes('dark') ? 'dark' : 'light'

    meta.content = THEME_COLOR[stored ?? scheme]
  }

  for (const option of document.querySelectorAll<HTMLButtonElement>('[data-mode-option]')) {
    option.setAttribute('aria-pressed', String(option.dataset.modeOption === (stored ?? 'auto')))
  }
}

function choose(choice: Choice): void {
  try {
    if (choice === 'auto') localStorage.removeItem(STORAGE_KEY)
    else localStorage.setItem(STORAGE_KEY, choice)
  } catch {
    // Storage unavailable (private mode): the choice holds for this page only.
    if (choice !== 'auto') document.documentElement.setAttribute('data-mode', choice)
  }

  // Day to night is the whole page changing colour at once: a same-document view
  // transition cross-fades it (the fade of a page change, global.css). Without the
  // API, and under reduced motion, it changes at once.
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches

  if (document.startViewTransition && !still) document.startViewTransition(apply)
  else apply()
}

function initTheme(): void {
  apply()

  for (const picker of document.querySelectorAll<HTMLElement>('[data-mode-picker]')) picker.hidden = false

  for (const option of document.querySelectorAll<HTMLButtonElement>('[data-mode-option]')) {
    option.addEventListener('click', () => choose(option.dataset.modeOption as Choice))
  }
}

initTheme()

/**
 * Day and night: `data-mode` on <html> is "light" | "dark" when pinned, absent for Auto
 * (the OS decides, live). The boot script in the head applies it before the first
 * paint; this keeps the pickers (views/chrome.rs, `mode_toggle`) and the browser chrome
 * colour in sync.
 */

const STORAGE_KEY = 'mc-appearance'

/**
 * Mobile browser chrome colour per resolved mode (the page's ground): the server
 * renders one theme-color tag per system scheme with the site's colours, so they are
 * read once, before anything changes them.
 */
const THEME_COLOR = { light: '', dark: '' }

for (const meta of document.querySelectorAll('meta[name="theme-color"]')) {
  THEME_COLOR[meta.media.includes('dark') ? 'dark' : 'light'] = meta.content
}

const darkQuery = matchMedia('(prefers-color-scheme: dark)')

/** The mode the visitor pinned, or `null` for Auto. */
const storedMode = () => {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)

    return raw === 'light' || raw === 'dark' ? raw : null
  } catch {
    return null
  }
}

const resolvedMode = () => storedMode() ?? (darkQuery.matches ? 'dark' : 'light')

/** Set an attribute on <html> only when it changes: every write restyles the whole page. */
const mark = (name, value) => {
  const root = document.documentElement

  if (root.getAttribute(name) === value) return

  if (value === null) root.removeAttribute(name)
  else root.setAttribute(name, value)
}

/**
 * Push the current mode onto <html>, the theme-color tags and the pickers. At load the
 * boot script has set the same mode already, so <html> stays untouched.
 */
function apply() {
  const stored = storedMode()
  const choice = stored ?? 'auto'

  mark('data-mode-resolved', resolvedMode())
  mark('data-mode', stored)

  // One tag per system scheme; pinned, both show the pinned ground.
  for (const meta of document.querySelectorAll('meta[name="theme-color"]')) {
    const scheme = meta.media.includes('dark') ? 'dark' : 'light'

    meta.content = THEME_COLOR[stored ?? scheme]
  }

  for (const option of document.querySelectorAll('[data-mode-option]')) {
    option.setAttribute('aria-pressed', String(option.dataset.modeOption === choice))
  }
}

function choose(choice) {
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

function initTheme() {
  apply()

  for (const picker of document.querySelectorAll('[data-mode-picker]')) picker.hidden = false

  for (const option of document.querySelectorAll('[data-mode-option]')) {
    option.addEventListener('click', () => choose(option.dataset.modeOption))
  }

  // Auto follows the system live, e.g. when it switches at sunset.
  darkQuery.addEventListener('change', () => {
    if (storedMode() === null) apply()
  })
}

initTheme()

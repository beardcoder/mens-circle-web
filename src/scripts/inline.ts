/**
 * The inline scripts of every <head> (SiteLayout, AdminLayout). The page CSP admits
 * inline scripts by hash only; `http/security.ts` hashes these exact strings, so render
 * them as the script's content and nothing else. Each is a function here, so it is linted and
 * type-checked like any other code, and inlined as its source.
 */
import rules from './speculation-rules.json'

/** Before the first paint: a colour mode pinned with ModeToggle (`mc-appearance`), so nothing flashes. Without one the page follows the system (theme.css). */
function boot(): void {
  try {
    const mode = localStorage.getItem('mc-appearance')

    if (mode === 'light' || mode === 'dark') document.documentElement.dataset.mode = mode
  } catch {
    // localStorage unavailable: the page follows the system.
  }
}

/**
 * The upright faces are on every page and preloaded: load them while the page parses,
 * so its first frame already sets them. Left to the first layout, they swap in a frame
 * later and the whole page is styled and laid out again, during a page transition while
 * the page slides in.
 */
function loadFonts(): void {
  document.fonts.forEach((face) => {
    if (face.style === 'normal' && face.status === 'unloaded') face.load().catch(() => {})
  })
}

const inline = (run: () => void): string => `(${run.toString()})()`

export const bootScript = inline(boot)

export const fontScript = inline(loadFonts)

/**
 * Chromium fetches a same-origin page when its link is hovered or pressed, with no
 * script on the page; other browsers simply navigate. Never the back office or the API.
 */
export const speculationRules = JSON.stringify(rules)

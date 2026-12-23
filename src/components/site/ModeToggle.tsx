import { useEffect, useSyncExternalStore } from 'hono/jsx'
import site from '@data/site.json'
import { cx } from '@lib/ui'

import Icon from '@components/shared/Icon'
import { inBrowser, island } from '@components/shared/island'

type Mode = 'light' | 'dark'
type Choice = Mode | 'auto'

const STORAGE_KEY = 'mc-appearance'

const THEME_COLOR: Record<Mode, string> = { light: site.themeColor, dark: site.themeColorDark }

const OPTIONS = [
  { mode: 'auto', label: 'Auto', icon: 'theme-auto', title: 'Wie das System' },
  { mode: 'light', label: 'Hell', icon: 'theme-light', title: 'Immer hell' },
  { mode: 'dark', label: 'Dunkel', icon: 'theme-dark', title: 'Immer dunkel' },
] as const

const storedMode = (): Mode | null => {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)

    return raw === 'light' || raw === 'dark' ? raw : null
  } catch {
    return null
  }
}

let choice: Choice = (inBrowser && storedMode()) || 'auto'
const listeners = new Set<() => void>()

const subscribe = (listener: () => void): (() => void) => {
  listeners.add(listener)

  return () => listeners.delete(listener)
}

function apply(): void {
  const root = document.documentElement

  if (choice === 'auto') root.removeAttribute('data-mode')
  else if (root.dataset.mode !== choice) root.dataset.mode = choice

  for (const meta of document.querySelectorAll<HTMLMetaElement>('meta[name="theme-color"]')) {
    meta.content = THEME_COLOR[choice === 'auto' ? (meta.media.includes('dark') ? 'dark' : 'light') : choice]
  }
}

function choose(next: Choice): void {
  try {
    if (next === 'auto') localStorage.removeItem(STORAGE_KEY)
    else localStorage.setItem(STORAGE_KEY, next)
  } catch {}

  choice = next
  listeners.forEach((listener) => listener())

  if (document.startViewTransition && !matchMedia('(prefers-reduced-motion: reduce)').matches) document.startViewTransition(apply)
  else apply()
}

function ModeToggle({ class: className }: { class?: string }) {
  const chosen = useSyncExternalStore(
    subscribe,
    () => choice,
    () => 'auto' as Choice,
  )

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

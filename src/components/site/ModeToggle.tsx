import { cx } from '@lib/jsx'

import { ThemeAuto, ThemeDark, ThemeLight } from '../../icons'

/**
 * The one display option: Auto (the system's setting), Hell or Dunkel, as three
 * quiet pressed-state buttons. It sits in the footer and, on phones, at the end of
 * the menu; its script (`ModeToggle.client.ts`) keeps every instance in sync. Hidden
 * until the script runs, so nothing without it looks clickable.
 */
interface Props {
  class?: string
}

const OPTIONS = [
  { mode: 'auto', label: 'Auto', Icon: ThemeAuto, title: 'Wie das System' },
  { mode: 'light', label: 'Hell', Icon: ThemeLight, title: 'Immer hell' },
  { mode: 'dark', label: 'Dunkel', Icon: ThemeDark, title: 'Immer dunkel' },
] as const

export default function ModeToggle({ class: className }: Props) {
  return (
    <div role="group" aria-label="Darstellung" data-mode-picker hidden class={cx('flex w-fit items-center border-2 border-current text-base', className)}>
      {OPTIONS.map((option) => (
        <button
          type="button"
          data-mode-option={option.mode}
          aria-pressed={option.mode === 'auto' ? 'true' : 'false'}
          title={option.title}
          class="inline-flex min-h-11 items-center gap-1.5 px-3 font-semibold text-fg transition-colors duration-150 ease-out hover:bg-fg/10 aria-pressed:bg-fg aria-pressed:text-surface"
        >
          <option.Icon aria-hidden="true" class="size-4" />
          {option.label}
        </button>
      ))}
    </div>
  )
}

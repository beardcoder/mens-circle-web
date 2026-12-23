export type ButtonVariant = 'primary' | 'secondary'
export type ButtonSize = 'sm' | 'md' | 'lg'

const BUTTON_BASE =
  'cut relative inline-flex items-center justify-center border-2 text-center font-sans font-bold leading-tight no-underline transition-[background-color,color,border-color,translate] duration-150 ease-out disabled:pointer-events-none disabled:opacity-50 aria-disabled:pointer-events-none aria-disabled:opacity-50 aria-busy:cursor-progress aria-busy:opacity-70 [@media(hover:hover)]:hover:translate-x-0.5 [@media(hover:hover)]:hover:-translate-y-0.5 active:translate-x-0 active:translate-y-0.5 motion-reduce:translate-0!'

const BUTTON_VARIANTS: Record<ButtonVariant, string> = {
  primary: 'border-accent bg-accent text-on-accent hover:border-fg hover:bg-fg hover:text-surface',
  secondary:
    'border-fg bg-transparent text-fg after:pointer-events-none after:absolute after:-right-0.5 after:-bottom-0.5 after:size-[0.7rem] after:bg-[linear-gradient(to_bottom_right,transparent_calc(50%-2.5px),currentColor_calc(50%-2.5px),currentColor_50%,transparent_50%)] hover:bg-fg hover:text-surface hover:after:opacity-0',
}

const BUTTON_SIZES: Record<ButtonSize, string> = {
  sm: 'min-h-11 gap-2 px-5 py-1 text-base',
  md: 'min-h-13 gap-2 px-6 py-2.5 text-md',
  lg: 'min-h-14 gap-2.5 px-7 py-2.5 text-md',
}

export const button = ({ variant = 'primary', size = 'md', block = false }: { variant?: ButtonVariant; size?: ButtonSize; block?: boolean } = {}): string =>
  [BUTTON_BASE, BUTTON_VARIANTS[variant], BUTTON_SIZES[size], block ? 'w-full' : ''].filter(Boolean).join(' ')

export const link = 'text-link underline decoration-2 underline-offset-[0.2em] hover:decoration-[3px]'

export const navLink =
  'inline-flex min-h-12 items-center px-3 text-base font-semibold underline-offset-[0.2em] hover:underline hover:decoration-2 aria-[current=page]:underline aria-[current=page]:decoration-accent aria-[current=page]:decoration-[3px]'

type ControlSize = 'md' | 'sm'

const CONTROL_BASE =
  'min-w-0 border-2 border-line-bold bg-surface font-sans text-fg placeholder:text-fg-muted disabled:cursor-not-allowed disabled:opacity-50 aria-invalid:border-3 aria-invalid:border-danger'

const CONTROL_SIZES: Record<ControlSize, string> = {
  md: 'block min-h-13 w-full px-3.5 py-2.5 text-md leading-normal',
  sm: 'block min-h-11 w-full px-3 py-2 text-base leading-normal',
}

export const control = (size: ControlSize = 'md', shape: 'pill' | 'multiline' = 'pill'): string =>
  [CONTROL_BASE, CONTROL_SIZES[size], shape === 'multiline' ? 'min-h-44 resize-y' : ''].filter(Boolean).join(' ')

export const fieldLabel = 'mb-1.5 block text-md font-bold text-fg'
export const fieldHint = 'mt-1.5 block text-sm text-fg-muted'

export const fieldError =
  'mt-2 flex items-start gap-2 text-base font-bold text-danger transition-[opacity,translate,display] transition-discrete duration-200 ease-out starting:translate-y-1 starting:opacity-0 motion-reduce:starting:translate-y-0 before:mt-px before:grid before:size-4.5 before:shrink-0 before:place-items-center before:bg-danger before:text-[0.6875rem] before:leading-none before:font-bold before:text-surface before:content-["!"]'

export const formStatus =
  'flex items-start gap-2 text-base font-medium transition-[opacity,translate,display] transition-discrete duration-200 ease-out starting:translate-y-1 starting:opacity-0 motion-reduce:starting:translate-y-0 before:mt-0.5 before:grid before:size-5 before:shrink-0 before:place-items-center before:text-xs before:leading-none before:font-bold before:text-surface data-[tone=error]:text-danger data-[tone=error]:before:bg-danger data-[tone=error]:before:content-["!"] data-[tone=success]:text-fg data-[tone=success]:before:bg-fg data-[tone=success]:before:content-["✓"]'

export const checkbox = 'mt-0.5 size-5 shrink-0 cursor-pointer accent-accent'

export const rowDisc =
  'grid size-9 shrink-0 place-items-center border-2 border-line-bold text-fg transition-colors duration-150 group-hover/row:border-fg group-focus-visible/row:border-fg'

export const label = 'font-sans text-base text-fg-muted'

type ClassValue = string | false | null | undefined | readonly ClassValue[]

export const cx = (...parts: ClassValue[]): string => {
  const tokens = new Set<string>()

  const add = (part: ClassValue): void => {
    if (Array.isArray(part)) part.forEach(add)
    else if (typeof part === 'string') for (const token of part.split(/\s+/)) if (token) tokens.add(token)
  }

  parts.forEach(add)

  return [...tokens].join(' ')
}

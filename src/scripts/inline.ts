import rules from './speculation-rules.json'

function boot(): void {
  try {
    const mode = localStorage.getItem('mc-appearance')

    if (mode === 'light' || mode === 'dark') document.documentElement.dataset.mode = mode
  } catch {}
}

function loadFonts(): void {
  document.fonts.forEach((face) => {
    if (face.style === 'normal' && face.status === 'unloaded') face.load().catch(() => {})
  })
}

const inline = (run: () => void): string => `(${run.toString()})()`

export const bootScript = inline(boot)

export const fontScript = inline(loadFonts)

export const speculationRules = JSON.stringify(rules)

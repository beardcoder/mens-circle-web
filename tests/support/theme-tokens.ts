import { mix } from './color'

interface Declaration {
  name: string
  value: string
}

interface Colour {
  name: string
  light: string | null
  dark: string | null
  derived: boolean
}

interface ThemeTokens {
  primitives: Record<string, string>
  colours: Colour[]
}

const block = (css: string, start: number): string => {
  const open = css.indexOf('{', start)
  let depth = 0

  for (let i = open; i < css.length; i += 1) {
    if (css[i] === '{') depth += 1

    if (css[i] === '}') {
      depth -= 1

      if (depth === 0) return css.slice(open + 1, i)
    }
  }

  return ''
}

export const declarations = (body: string): Declaration[] => {
  const found: Declaration[] = []
  const pattern = /(--[\w-]+)\s*:\s*/g
  let match: RegExpExecArray | null

  while ((match = pattern.exec(body))) {
    let depth = 0
    let end = pattern.lastIndex

    for (; end < body.length; end += 1) {
      const char = body[end]

      if (char === '(') depth += 1
      else if (char === ')') depth -= 1
      else if (char === ';' && depth === 0) break
    }

    const value = body
      .slice(pattern.lastIndex, end)
      .replace(/\/\*[\s\S]*?\*\//g, '')
      .replace(/\s+/g, ' ')
      .trim()

    found.push({ name: match[1], value })
    pattern.lastIndex = end + 1
  }

  return found
}

const HEX = /#[0-9a-f]{6}\b/i

export const splitModes = (value: string): { light: string; dark: string } => {
  const inner = /^light-dark\((.*)\)$/.exec(value)?.[1]

  if (!inner) return { light: value, dark: value }

  let depth = 0

  for (let i = 0; i < inner.length; i += 1) {
    if (inner[i] === '(') depth += 1
    else if (inner[i] === ')') depth -= 1
    else if (inner[i] === ',' && depth === 0) return { light: inner.slice(0, i).trim(), dark: inner.slice(i + 1).trim() }
  }

  return { light: value, dark: value }
}

const MIX = /^color-mix\(in srgb, var\(--p-([\w-]+)\) ([\d.]+)%, var\(--p-([\w-]+)\)\)$/

export const resolve = (value: string, primitives: ThemeTokens['primitives']): string | null => {
  const ref = /^var\(--p-([\w-]+)\)$/.exec(value.trim())

  if (ref) return primitives[ref[1]] ?? null

  const mixed = MIX.exec(value.trim())
  const [a, b] = mixed ? [primitives[mixed[1]], primitives[mixed[3]]] : []

  if (mixed && a && b) return mix(a, b, Number(mixed[2]))

  return HEX.exec(value)?.[0].toLowerCase() ?? null
}

const colour = (decl: Declaration, primitives: ThemeTokens['primitives']): Colour => {
  const modes = splitModes(decl.value)
  const light = resolve(modes.light, primitives)
  const dark = resolve(modes.dark, primitives)

  return { name: decl.name.replace('--color-', ''), light, dark, derived: !light || !dark }
}

export const parseTheme = (css: string): ThemeTokens => {
  const theme = declarations(block(css, css.indexOf('@theme')))
  const root = block(css, css.indexOf(':root {', css.indexOf('@layer base')))
  const primitives: ThemeTokens['primitives'] = {}

  for (const d of declarations(root.replace(/@media[^{]*\{[^}]*\}/g, '')).filter((x) => x.name.startsWith('--p-'))) {
    const hex = HEX.exec(d.value)?.[0].toLowerCase()

    if (hex) primitives[d.name.replace('--p-', '')] = hex
  }

  return {
    primitives,
    colours: theme.filter((d) => d.name.startsWith('--color-') && d.value !== 'initial').map((d) => colour(d, primitives)),
  }
}

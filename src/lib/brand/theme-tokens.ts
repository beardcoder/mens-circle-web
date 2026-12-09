/**
 * Reads the colours out of `src/styles/theme.css`, the one source of truth: the
 * primitives (`--p-*` on `:root`) and the colour roles of the `@theme` block with
 * their light and dark values. The brand and contrast tests use it, so they keep
 * no copy that could drift.
 * Pure: give it the file's text. A declaration's trailing comment is its note.
 */

import { mix } from '@lib/brand/color'

export interface Declaration {
  name: string
  value: string
  note: string
}

interface ColourValue {
  /** Resolved hex, or `null` when the value has none (a mix with `transparent`). */
  hex: string | null
  /** The primitive it is (`paper`), if it is one unmixed. */
  primitive: string | null
}

interface Colour {
  name: string
  light: ColourValue
  dark: ColourValue
  /** No single hex in one of the modes. */
  derived: boolean
  note: string
}

export interface ThemeTokens {
  primitives: Record<string, { light: string; dark: string }>
  colours: Colour[]
}

/** The text between the brace that opens after `start` and its partner. */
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

/** Splits a block into custom property declarations, each with the comment that trails it on its line. */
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

    const rest = body.slice(end + 1, body.indexOf('\n', end + 1) === -1 ? undefined : body.indexOf('\n', end + 1))
    const note = /^\s*\/\*\s*([\s\S]*?)\s*\*\//.exec(rest)?.[1] ?? ''

    found.push({ name: match[1], value, note })
    pattern.lastIndex = end + 1
  }

  return found
}

const HEX = /#[0-9a-f]{6}\b/i

/** `light-dark(a, b)` or one value into both modes; the comma that parts them is the one outside any bracket. */
const splitModes = (value: string): { light: string; dark: string } => {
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

/** A primitive, two primitives mixed, or a hex; anything else (a mix with `transparent`) has no hex. */
const resolve = (value: string, primitives: ThemeTokens['primitives'], mode: 'light' | 'dark'): ColourValue => {
  const ref = /^var\(--p-([\w-]+)\)$/.exec(value.trim())

  if (ref) return { hex: primitives[ref[1]]?.[mode] ?? null, primitive: ref[1] }

  const mixed = MIX.exec(value.trim())
  const [a, b] = mixed ? [primitives[mixed[1]]?.[mode], primitives[mixed[3]]?.[mode]] : []

  if (mixed && a && b) return { hex: mix(a, b, Number(mixed[2])), primitive: null }

  return { hex: HEX.exec(value)?.[0].toLowerCase() ?? null, primitive: null }
}

const colour = (decl: Declaration, primitives: ThemeTokens['primitives']): Colour => {
  const modes = splitModes(decl.value)
  const light = resolve(modes.light, primitives, 'light')
  const dark = resolve(modes.dark, primitives, 'dark')

  return { name: decl.name.replace('--color-', ''), light, dark, derived: !light.hex || !dark.hex, note: decl.note }
}

export const parseTheme = (css: string): ThemeTokens => {
  const theme = declarations(block(css, css.indexOf('@theme')))
  const rootStart = css.indexOf(':root {', css.indexOf('@layer base'))
  const root = block(css, rootStart)
  const primitives: ThemeTokens['primitives'] = {}

  for (const d of declarations(root.replace(/@media[^{]*\{[^}]*\}/g, '')).filter((x) => x.name.startsWith('--p-'))) {
    const modes = splitModes(d.value)
    const light = HEX.exec(modes.light)?.[0].toLowerCase()
    const dark = HEX.exec(modes.dark)?.[0].toLowerCase()

    if (light && dark) primitives[d.name.replace('--p-', '')] = { light, dark }
  }

  return {
    primitives,
    colours: theme.filter((d) => d.name.startsWith('--color-') && d.value !== 'initial').map((d) => colour(d, primitives)),
  }
}

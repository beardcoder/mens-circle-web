import { readFileSync } from 'node:fs'
import { expect, test } from 'bun:test'

import { BRAND } from '../src/lib/brand/palette'
import { contrast as ratio } from './support/color'
import { declarations, parseTheme, resolve, splitModes } from './support/theme-tokens'

const css = readFileSync(new URL('../src/styles/theme.css', import.meta.url), 'utf8')
const tokens = parseTheme(css)

const role = (name: string, mode: 'light' | 'dark'): string => {
  const hex = tokens.colours.find((c) => c.name === name)?.[mode]

  expect(hex, `${name} (${mode}) has no hex`).toBeTruthy()

  return hex!
}

const utility = (name: string): Map<string, { light: string; dark: string }> => {
  const start = css.indexOf(`@utility ${name} {`)

  return new Map(
    declarations(css.slice(start, css.indexOf('}', start))).map((d) => {
      const modes = splitModes(d.value)

      return [d.name.replace(/^--(color-)?/, ''), { light: resolve(modes.light, tokens.primitives) ?? '', dark: resolve(modes.dark, tokens.primitives) ?? '' }]
    }),
  )
}

const GROUNDS = {
  light: (): string[] => [role('ground', 'light'), role('ground-alt', 'light')],
  dark: (): string[] => [role('ground', 'dark'), role('ground-alt', 'dark'), BRAND.ink],
}

for (const mode of ['light', 'dark'] as const) {
  test(`${mode}: text ≥ 4.5:1, control lines and the accent ≥ 3:1 on every ground`, () => {
    for (const ground of GROUNDS[mode]()) {
      for (const text of ['fg', 'fg-soft', 'fg-muted', 'link', 'danger']) {
        expect(ratio(role(text, mode), ground), `${text} on ${ground}`).toBeGreaterThanOrEqual(4.5)
      }

      for (const drawn of ['line-bold', 'accent']) {
        expect(ratio(role(drawn, mode), ground), `${drawn} on ${ground}`).toBeGreaterThanOrEqual(3)
      }
    }
  })

  test(`${mode}: the label on a filled button reads, at rest and under the pointer`, () => {
    for (const fill of ['accent', 'accent-strong']) {
      expect(ratio(role('on-accent', mode), role(fill, mode)), `on-accent on ${fill}`).toBeGreaterThanOrEqual(4.5)
    }
  })
}

test('the dark ground re-declares each role with its dark value', () => {
  const squeeze = (value: string) => value.replace(/\s/g, '')
  const theme = new Map(declarations(css.slice(css.indexOf('@theme'), css.indexOf('@utility'))).map((d) => [d.name, d.value]))
  const start = css.indexOf('@utility surface-dark')
  const dark = declarations(css.slice(start, css.indexOf('}', start))).filter((d) => d.name !== '--color-surface')

  expect(dark.length).toBeGreaterThan(5)

  for (const { name, value } of dark) {
    expect(squeeze(theme.get(name)!), name).toEndWith(`,${squeeze(value)})`)
  }
})

test('moss: text ≥ 4.5:1, control lines and the accent ≥ 3:1', () => {
  const moss = utility('surface-moss')

  for (const text of ['fg', 'fg-soft', 'fg-muted', 'link', 'danger']) {
    expect(ratio(moss.get(text)!.light, BRAND.moss), text).toBeGreaterThanOrEqual(4.5)
  }

  for (const drawn of ['line-bold', 'accent']) {
    expect(ratio(moss.get(drawn)!.light, BRAND.moss), drawn).toBeGreaterThanOrEqual(3)
  }
})

for (const mode of ['light', 'dark'] as const) {
  test(`${mode}: text on the evening sky ≥ 4.5:1 on every ring`, () => {
    const scene = utility('scene')
    const text = utility('on-scene')

    for (const ring of ['scene-ring-1', 'scene-ring-2', 'scene-ring-3', 'scene-ring-4']) {
      const sky = scene.get(ring)![mode]

      expect(ratio(role('fg', mode), sky), `fg on ${ring}`).toBeGreaterThanOrEqual(4.5)
      expect(ratio(text.get('link')![mode], sky), `link on ${ring}`).toBeGreaterThanOrEqual(4.5)
      expect(ratio(text.get('fg-muted')![mode], sky), `fg-muted on ${ring}`).toBeGreaterThanOrEqual(4.5)
    }
  })
}

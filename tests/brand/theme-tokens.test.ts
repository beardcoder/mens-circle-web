import { readFileSync } from 'node:fs'
import { expect, test } from 'bun:test'

import { declarations, parseTheme } from '../../src/lib/brand/theme-tokens'

const tokens = parseTheme(readFileSync(new URL('../../src/styles/theme.css', import.meta.url), 'utf8'))

test('a declaration keeps its trailing comment as its note, and multi-line values whole', () => {
  const found = declarations(`
    --a: 1rem; /* the note */
    --b: linear(
      0,
      1
    );
  `)

  expect(found).toEqual([
    { name: '--a', value: '1rem', note: 'the note' },
    { name: '--b', value: 'linear( 0, 1 )', note: '' },
  ])
})

test('the primitives resolve to hex in both modes', () => {
  expect(Object.keys(tokens.primitives)).toEqual(['paper', 'ink', 'char', 'moss', 'accent'])
  expect(tokens.primitives.paper).toEqual({ light: '#efece6', dark: '#efece6' })
})

test('the colour roles resolve through the primitives; mixed ones are marked', () => {
  const role = (name: string) => tokens.colours.find((c) => c.name === name)!

  expect(role('ground').light).toEqual({ hex: '#efece6', primitive: 'paper' })
  expect(role('ground').dark).toEqual({ hex: '#161817', primitive: null })
  expect(role('fg-muted').light.hex).toBe('#565755')
  expect(role('accent').dark).toEqual({ hex: '#e2491b', primitive: 'accent' })
  expect(role('overlay').derived).toBe(true)

  for (const c of tokens.colours.filter((x) => !x.derived)) {
    expect(c.light.hex, c.name).toMatch(/^#[0-9a-f]{6}$/)
    expect(c.dark.hex, c.name).toMatch(/^#[0-9a-f]{6}$/)
  }
})

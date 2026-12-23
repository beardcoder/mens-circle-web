import { readFileSync } from 'node:fs'
import { expect, test } from 'bun:test'

import { declarations, parseTheme } from './support/theme-tokens'

const tokens = parseTheme(readFileSync(new URL('../src/styles/theme.css', import.meta.url), 'utf8'))

test('declarations keep multi-line values whole and leave comments out', () => {
  const found = declarations(`
    --a: 1rem; /* a comment */
    --b: linear(
      0, /* a comment */
      1
    );
  `)

  expect(found).toEqual([
    { name: '--a', value: '1rem' },
    { name: '--b', value: 'linear( 0, 1 )' },
  ])
})

test('the primitives resolve to hex in both modes', () => {
  expect(Object.keys(tokens.primitives)).toEqual(['paper', 'ink', 'char', 'moss', 'accent', 'glow'])
  expect(tokens.primitives.paper).toBe('#efece6')
})

test('the colour roles resolve through the primitives; mixed ones are marked', () => {
  const role = (name: string) => tokens.colours.find((c) => c.name === name)!

  expect(role('ground').light).toBe('#efece6')
  expect(role('ground').dark).toBe('#161817')
  expect(role('fg-muted').light).toBe('#565755')
  expect(role('accent').dark).toBe('#e2491b')
  expect(role('overlay').derived).toBe(true)

  for (const c of tokens.colours.filter((x) => !x.derived)) {
    expect(c.light, c.name).toMatch(/^#[0-9a-f]{6}$/)
    expect(c.dark, c.name).toMatch(/^#[0-9a-f]{6}$/)
  }
})

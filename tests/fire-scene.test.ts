import { expect, test } from 'bun:test'

import { circleOf, moonPhase, seats } from '../src/lib/fire-scene'

test('the moon phase matches known new and full moons', () => {
  const distance = (a: number, b: number): number => Math.min(Math.abs(a - b), 1 - Math.abs(a - b))

  expect(distance(moonPhase(new Date(Date.UTC(2024, 11, 15, 9, 2))), 0.5)).toBeLessThan(0.02)
  expect(distance(moonPhase(new Date(Date.UTC(2024, 11, 30, 22, 27))), 0)).toBeLessThan(0.02)
})

test('every taken place has a man, every other one an outline', () => {
  expect(circleOf(13, 3).seated).toHaveLength(3)
  expect(circleOf(13, 3).empty).toHaveLength(9)
  expect(circleOf(9, 0).seated).toHaveLength(0)
  // Clamped to 4 places: three around the fire beside the visitor's.
  expect(circleOf(3, 9).seated).toHaveLength(3)
})

test("the site's circle stays six men and the visitor's place", () => {
  expect(seats).toHaveLength(6)
  expect(circleOf().empty).toHaveLength(0)
})

test('a fuller circle has the bigger fire', () => {
  expect(circleOf(9, 8).flameScale).toBeGreaterThan(circleOf(9, 0).flameScale)
})

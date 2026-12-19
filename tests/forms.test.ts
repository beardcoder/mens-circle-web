import { expect, test } from 'bun:test'
import { z } from 'zod'

import { InputError, parseForm, readForm } from '../src/http/forms'

const form = (fields: Record<string, string>) => {
  const data = new FormData()

  for (const [name, value] of Object.entries(fields)) data.append(name, value)

  return data
}

const schema = z.object({
  title: z.string().trim().min(1, 'Bitte gib einen Titel an.'),
  note: z.string().optional(),
  seats: z.number().int().min(1),
  published: z.boolean(),
  kind: z.string().default('abend'),
})

test('a form reads as its schema expects it', () => {
  expect(readForm(form({ title: 'Abend', note: '', seats: '8', published: 'on' }), schema)).toEqual({
    title: 'Abend',
    note: undefined,
    seats: 8,
    published: true,
    kind: 'abend',
  })
  expect(readForm(form({}), schema)).toEqual({ title: null, note: undefined, seats: null, published: false, kind: 'abend' })
})

test('a refused form names the first message per field', () => {
  try {
    parseForm(form({ title: ' ', seats: '0' }), schema)
    throw new Error('accepted')
  } catch (err) {
    expect(err).toBeInstanceOf(InputError)
    expect((err as InputError).fields.title).toBe('Bitte gib einen Titel an.')
    expect(Object.keys((err as InputError).fields).sort()).toEqual(['seats', 'title'])
  }
})

test('an accepted form is the parsed input', () => {
  expect(parseForm(form({ title: ' Abend ', seats: '3' }), schema)).toEqual({ title: 'Abend', seats: 3, published: false, kind: 'abend' })
})

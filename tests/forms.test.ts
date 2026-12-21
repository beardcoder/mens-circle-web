import { expect, test } from 'bun:test'
import { Hono } from 'hono'
import { z } from 'zod'

import { answerWrite, write } from '../src/actions/guards'
import { checkbox, privacy, text } from '../src/lib/fields'

const schema = z.object({
  title: z.string({ error: 'Bitte gib einen Titel an.' }).trim().min(1, { error: 'Bitte gib einen Titel an.' }),
  note: text(20),
  seats: z.coerce.number().int().min(1, { error: 'Mindestens ein Platz.' }),
  published: checkbox,
  kind: z.string().default('abend'),
})

const app = new Hono()
  .post(
    '/',
    write(schema)((_c, { form }) => form),
  )
  .onError(answerWrite)

/** A form as lib/form.ts sends it: FormData, multipart. */
async function post(fields: Record<string, string>): Promise<{ status: number; body: Record<string, unknown> }> {
  const data = new FormData()

  for (const [name, value] of Object.entries(fields)) data.append(name, value)

  const response = await app.request('/', { method: 'POST', body: data })

  return { status: response.status, body: (await response.json()) as Record<string, unknown> }
}

test('a form reads as its schema expects it', async () => {
  expect(await post({ title: ' Abend ', note: '', seats: '8', published: 'on' })).toEqual({
    status: 200,
    body: { title: 'Abend', note: '', seats: 8, published: true, kind: 'abend' },
  })
  expect((await post({ title: 'Abend', seats: '3' })).body).toEqual({ title: 'Abend', note: '', seats: 3, published: false, kind: 'abend' })
})

test('a refused form names the first message per field', async () => {
  const { status, body } = await post({ title: ' ', seats: '0' })

  expect(status).toBe(400)
  expect(body.error).toBe('Bitte prüfe die markierten Angaben.')
  expect(body.fields).toEqual({ title: 'Bitte gib einen Titel an.', seats: 'Mindestens ein Platz.' })
})

test('the consent box counts only when ticked', async () => {
  const consent = new Hono()
    .post(
      '/',
      write(z.object({ privacy }))((_c, { form }) => form),
    )
    .onError(answerWrite)
  const send = async (fields: Record<string, string>) =>
    (await consent.request('/', { method: 'POST', body: new URLSearchParams(fields) })).json() as Promise<Record<string, unknown>>
  const refused = { error: 'Bitte prüfe die markierten Angaben.', fields: { privacy: 'Bitte setze das Häkchen bei der Datenschutzerklärung.' } }

  expect(await send({ privacy: 'on' })).toEqual({ privacy: true })
  expect(await send({})).toEqual(refused)
  expect(await send({ privacy: 'off' })).toEqual(refused)
})

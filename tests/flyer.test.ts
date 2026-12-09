import { readFileSync } from 'node:fs'
import { expect, test } from 'bun:test'

import { renderFlyer } from '../src/features/events/server/flyer'

const font = (name: string) => readFileSync(new URL(`../src/assets/pdf-fonts/${name}`, import.meta.url))

test('the flyer renders one A4 page as a PDF', async () => {
  const pdf = await renderFlyer(
    {
      slug: 'testabend',
      title: 'Männerkreis',
      event_date: '2099-01-01',
      start_time: '19:00',
      end_time: '21:30',
      location: 'Gemeindehaus',
      street: 'Hauptstraße 1',
      postal_code: '94315',
      city: 'Straubing',
    },
    'https://mens-circle.de/',
    { display: font('display-800.ttf'), text: font('text-400.ttf'), bold: font('text-700.ttf') },
  )
  const head = pdf.subarray(0, 4).toString()
  const body = pdf.toString('latin1')

  expect(head).toBe('%PDF')
  expect(body.match(/\/Type \/Page\b/g)).toHaveLength(1)
  expect(body).toContain('/MediaBox [0 0 595.28 841.89]')
})

import { readFileSync } from 'node:fs'
import { expect, test } from 'bun:test'

const read = (path: string) => readFileSync(new URL(path, import.meta.url), 'utf8')

/** A view's text as JSX renders it: a line break inside text is one space. */
const text = (path: string) =>
  read(path)
    .replace(/\{\s*['"] ['"]\s*\}/g, ' ')
    .replace(/\s+/g, ' ')

test('the privacy policy names the retention the job applies', () => {
  const policy = text('../src/routes/datenschutz.tsx')

  expect(policy).toMatch(/import \{\s*DEFAULT_RETENTION_DAYS as DAYS\s*\} from ['"]@features\/registrations\/registration['"]/)
  expect(policy).toContain('{DAYS} Tage nach dem Termin')
  // No hard-coded period that could drift from the constant.
  expect(policy).not.toMatch(/\b\d+ Tage nach dem Termin/)
})

test('RETENTION_DAYS can shorten the period but never extend it beyond the policy', () => {
  const config = read('../src/server/config.ts')

  expect(config).toMatch(/RETENTION_DAYS: Math\.min\(DEFAULT_RETENTION_DAYS,/)
})

test('the newsletter promise and the policy say the same', () => {
  const policy = text('../src/routes/datenschutz.tsx')

  expect(policy).toContain('Über den Verteiler verschicke ich nur Termin-Informationen.')
  expect(policy).not.toContain('passende Impulse')
  expect(text('../src/routes/home.tsx')).toContain('Der Verteiler ist nur für Termine da.')
})

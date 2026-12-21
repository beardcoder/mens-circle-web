/** `GET /llms.txt`: the site in a few lines for language models. */
import { Hono } from 'hono'

import site from '@data/site.json'
import type { AppEnv } from '@lib/page'

export default new Hono<AppEnv>().get('/', (c) => {
  const url = (path: string) => new URL(path, c.var.site).href

  return c.text(
    `# ${site.siteName}

> ${site.description}

## Seiten

- [Männerkreis in Straubing](${url('/')}): Ablauf der Treffen, Atemübungen und die Absprachen für Gespräche im Kreis.
- [Termine und Anmeldung](${url('/event')}): Hier stehen die nächsten Treffen, die Treffpunkte und die freien Plätze.
- [Warum ich den Männerkreis leite](${url('/warum-ich-den-maennerkreis-leite')}): Markus Sommer über die Gründung des Kreises und seine Rolle in der Runde.
`,
    200,
    { 'Content-Type': 'text/plain; charset=utf-8' },
  )
})

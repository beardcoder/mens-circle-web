/** `GET /llms.txt`: the site in a few lines for language models. */
import site from '@data/site.json'

import type { Route } from '../http/route'

export default {
  GET(ctx) {
    const url = (path: string) => new URL(path, ctx.site).href

    return new Response(
      `# ${site.siteName}

> ${site.description}

## Seiten

- [Männerkreis in Straubing](${url('/')}): Ablauf der Treffen, Atemübungen und die Absprachen für Gespräche im Kreis.
- [Termine und Anmeldung](${url('/event')}): Hier stehen die nächsten Treffen, die Treffpunkte und die freien Plätze.
- [Warum ich den Männerkreis leite](${url('/warum-ich-den-maennerkreis-leite')}): Markus Sommer über die Gründung des Kreises und seine Rolle in der Runde.
`,
      { headers: { 'Content-Type': 'text/plain; charset=utf-8' } },
    )
  },
} satisfies Route

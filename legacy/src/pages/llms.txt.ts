import type { APIRoute } from 'astro'

import site from '../data/site.json'

export const prerender = true

export const GET: APIRoute = ({ site: siteUrl }) => {
  const url = (path: string) => new URL(path, siteUrl).href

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
}

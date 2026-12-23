import { raw } from 'hono/html'

import { assets } from '@lib/assets'

import { bootScript, fontScript } from '../scripts/inline'

export default function AssetTags({ area, modeScript = true }: { area: 'site' | 'admin'; modeScript?: boolean }) {
  const { stylesheet, script, chunks, fonts, dev } = assets(area)

  return (
    <>
      {modeScript && <script>{raw(bootScript)}</script>}
      {fonts.map((href) => (
        <link rel="preload" href={href} as="font" type="font/woff2" crossorigin="" />
      ))}
      <link rel="stylesheet" href={stylesheet} />
      <script>{raw(fontScript)}</script>
      {dev && <script type="module" src="/@vite/client" />}
      <script type="module" src={script} />
      {chunks.map((href) => (
        <link rel="modulepreload" href={href} />
      ))}
    </>
  )
}

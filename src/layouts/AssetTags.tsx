import { raw } from 'hono/html'

import { assets } from '@lib/assets'

import { bootScript, fontScript } from '../scripts/inline'

/**
 * The head's tags every page shares, on the site and in the back office: the boot
 * script before the first paint, both faces preloaded (they are in the first viewport),
 * the stylesheet, the font script, Vite's client without a build, and the area's
 * script with the chunks it imports.
 */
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

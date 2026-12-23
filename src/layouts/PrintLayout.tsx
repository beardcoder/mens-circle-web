import type { PropsWithChildren } from 'hono/jsx'

import AssetTags from '@layouts/AssetTags'

export default function PrintLayout({ title, children }: PropsWithChildren<{ title: string }>) {
  return (
    <html lang="de" dir="ltr" data-mode="light">
      <head>
        <meta charset="UTF-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <title>{title}</title>
        <meta name="robots" content="noindex" />
        <link rel="icon" href="/favicon.svg" type="image/svg+xml" />
        <AssetTags area="site" modeScript={false} />
      </head>
      <body class="surface-alt pb-12 print:p-0">{children}</body>
    </html>
  )
}

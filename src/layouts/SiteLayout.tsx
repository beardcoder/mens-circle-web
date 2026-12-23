import { raw } from 'hono/html'
import type { PropsWithChildren } from 'hono/jsx'

import BackToTop from '@components/site/BackToTop'
import Footer from '@components/site/Footer'
import Header, { type HeaderProps } from '@components/site/Header'
import SeoHead, { type SeoProps } from '@components/site/SeoHead'
import AssetTags from '@layouts/AssetTags'

import { speculationRules } from '../scripts/inline'

export type SitePageProps = SeoProps & {
  headerEventTime?: HeaderProps['eventTime']
  headerAction?: HeaderProps['action']
}

export default function SiteLayout({ headerAction, headerEventTime, children, ...seo }: PropsWithChildren<SitePageProps>) {
  return (
    <html lang="de" dir="ltr">
      <head>
        <meta charset="UTF-8" />
        <SeoHead {...seo} />
        <AssetTags area="site" />
        <script type="speculationrules">{raw(speculationRules)}</script>
      </head>
      <body>
        <span id="top" tabindex={-1}></span>

        <a
          href="#main"
          class="fixed -top-full left-4 z-50 bg-fg px-5 py-3 text-base font-bold text-surface transition-[top] duration-180 focus:top-2 print:hidden"
        >
          Zum Inhalt springen
        </a>

        <div
          data-scroll-line
          aria-hidden="true"
          class="pointer-events-none fixed inset-y-0 left-0 z-20 w-[5px] origin-top scale-y-0 bg-accent print:hidden"
        ></div>

        <Header eventTime={headerEventTime} action={headerAction} />

        <main id="main" tabindex={-1}>
          {children}

          <BackToTop />
        </main>

        <Footer />
      </body>
    </html>
  )
}

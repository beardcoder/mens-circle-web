import { raw } from 'hono/html'
import type { PropsWithChildren } from 'hono/jsx'

import BackToTop from '@components/site/BackToTop'
import Footer from '@components/site/Footer'
import Header, { type HeaderProps } from '@components/site/Header'
import SeoHead, { type SeoProps } from '@components/site/SeoHead'
import AssetTags from '@layouts/AssetTags'

import { speculationRules } from '../scripts/inline'

/** What a public page hands its frame (`c.render(content, props)`, src/app.tsx): its head and the header's call to action. */
export type SitePageProps = SeoProps & {
  headerEventTime?: HeaderProps['eventTime']
  headerAction?: HeaderProps['action']
}

/**
 * The frame of every public page, rendered by the site's jsxRenderer: the head
 * (SeoHead, AssetTags, the speculation rules), header, main and footer.
 */
export default function SiteLayout({ headerAction, headerEventTime, children, ...seo }: PropsWithChildren<SitePageProps>) {
  return (
    <html lang="de" dir="ltr">
      <head>
        <meta charset="UTF-8" />
        {/* Viewport and title first, then the scripts that must run before the first paint. */}
        <SeoHead {...seo} />
        <AssetTags area="site" />
        <script type="speculationrules">{raw(speculationRules)}</script>
      </head>
      <body>
        {/* Top sentinel: a static, in-flow target at position 0 for scroll-to-top; it
            takes the focus there, so the next Tab starts at the top (BackToTop). */}
        <span id="top" tabindex={-1}></span>

        <a
          href="#main"
          class="fixed -top-full left-4 z-50 bg-fg px-5 py-3 text-base font-bold text-surface transition-[top] duration-180 focus:top-2 print:hidden"
        >
          Zum Inhalt springen
        </a>

        {/* An ember line at the left edge that grows with the scroll (global.css, "Motion: scroll"). */}
        <div
          data-scroll-line
          aria-hidden="true"
          class="pointer-events-none fixed inset-y-0 left-0 z-20 w-[5px] origin-top scale-y-0 bg-accent print:hidden"
        ></div>

        <Header eventTime={headerEventTime} action={headerAction} />

        <main id="main" tabindex={-1}>
          {children}

          {/* Fixed to the corner, but inside a landmark, on the page's own colours. */}
          <BackToTop />
        </main>

        <Footer />
      </body>
    </html>
  )
}

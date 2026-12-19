import type { PropsWithChildren } from '@kitajs/html'
import { assetUrl } from '@lib/assets'
import { button } from '@lib/ui'

import Section from '@components/site/ui/Section'

/**
 * The host, on the stone band: his photograph cut at one corner and running to
 * the window's left edge, beside it who he is and why he leads the evenings.
 * Pre-sized files with a written `srcset`.
 */
interface Props extends PropsWithChildren {
  anchor: string
  title: string
}

export default function Moderator({ anchor, title, children }: Props) {
  const photo480 = assetUrl('images/markus-kreis-480.avif')
  const photo720 = assetUrl('images/markus-kreis-720.avif')
  const photo960 = assetUrl('images/markus-kreis-960.avif')

  return (
    <Section id={anchor} ground="alt" cut="up" labelledby={`${anchor}-title`} innerClass="grid items-center gap-12 lg:grid-cols-12">
      <div class="cut-lg lg:col-span-7 lg:-ml-(--edge)">
        <img
          src={photo960}
          srcset={`${photo480} 480w, ${photo720} 720w, ${photo960} 960w`}
          sizes="(min-width: 64rem) 60vw, 100vw"
          alt="Markus Sommer sitzt im Abendlicht auf einem Felsen und schaut über bewaldete Hügel."
          width="960"
          height="720"
          loading="lazy"
          decoding="async"
          class="aspect-4/3 w-full object-cover"
        />
      </div>
      <div class="lg:col-span-5 lg:col-start-8">
        <h2 id={`${anchor}-title`} data-reveal class="text-section">
          {title}
        </h2>
        <div class="mt-6 grid max-w-[52ch] gap-4">{children}</div>
        <p class="mt-8">
          <a class={button({ variant: 'secondary' })} href="/warum-ich-den-maennerkreis-leite">
            Warum ich den Männerkreis leite
          </a>
        </p>
      </div>
    </Section>
  )
}

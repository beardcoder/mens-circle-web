import { button } from '@lib/ui'

import NightScene from '@components/site/blocks/NightScene'

interface Props {
  title: string
  buttonLink: string
  buttonText: string
}

export default function Cta({ title, buttonLink, buttonText }: Props) {
  return (
    <NightScene id="naechster-kreis">
      <h2 id="naechster-kreis-title" class="text-section lg:col-span-9">
        {title}
      </h2>
      <p class="lg:col-span-3 lg:justify-self-end">
        <a class={button({ size: 'lg' })} href={buttonLink} data-umami-event="cta-click" data-umami-event-location="cta-block">
          {buttonText}
        </a>
      </p>
    </NightScene>
  )
}

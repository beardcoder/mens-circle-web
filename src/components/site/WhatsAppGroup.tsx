import site from '@data/site.json'
import { link } from '@lib/ui'

export default function WhatsAppGroup() {
  return (
    <p class="mt-8">
      Für den Austausch zwischen den Treffen gibt es die{' '}
      <a
        class={link}
        href={site.whatsappCommunityLink}
        target="_blank"
        rel="noopener noreferrer"
        data-umami-event="whatsapp-click"
        data-umami-event-type="community-join"
      >
        WhatsApp-Gruppe
        <span class="sr-only"> (öffnet WhatsApp in einem neuen Tab)</span>
      </a>
      .
    </p>
  )
}

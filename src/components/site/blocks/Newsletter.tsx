import NightScene from '@components/site/blocks/NightScene'
import NewsletterForm from '@components/site/forms/NewsletterForm'
import WhatsAppGroup from '@components/site/WhatsAppGroup'

interface Props {
  title: string
  text: string
  location: string
}

export default function Newsletter({ title, text, location }: Props) {
  return (
    <NightScene id="benachrichtigung" people={false}>
      <h2 id="benachrichtigung-title" data-reveal class="text-section lg:col-span-7">
        {title}
      </h2>
      <div class="lg:col-span-5">
        <p class="mb-6 text-lg">{text}</p>
        <NewsletterForm context={{ location }} />
        <WhatsAppGroup />
      </div>
    </NightScene>
  )
}

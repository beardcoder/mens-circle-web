/** `/event`: every coming evening, the questions around a sign-up and where to read on. */
import site from '@data/site.json'
import { readSchedule } from '@features/events/server'
import { breadcrumbSchema, eventSeriesSchema } from '@features/events/seo'
import { link } from '@lib/ui'

import Faq from '@components/site/blocks/Faq'
import LinkBand from '@components/site/blocks/LinkBand'
import EventList from '@components/site/event/EventList'
import PageIntro from '@components/site/PageIntro'
import AccordionItem from '@components/site/ui/AccordionItem'
import SiteLayout from '@layouts/SiteLayout'

import { page } from '../http/route'

export default page({
  sitemap: true,

  load(ctx) {
    const events = readSchedule()

    if (events) {
      ctx.publicCache = true
    } else {
      ctx.status = 503
      ctx.headers.set('Cache-Control', 'no-store')
    }

    return { events }
  },

  view: ({ events }, { site: siteUrl }) => {
    const canonical = new URL('/event', siteUrl).href

    return (
      <SiteLayout
        title="Männerkreis Straubing | Termine und Anmeldung"
        description="Wann trifft sich der Männerkreis im Raum Straubing? Hier findest du die Termine mit Treffpunkt, freien Plätzen und Anmeldung. Teilnahme auf Spendenbasis."
        schemas={[eventSeriesSchema(siteUrl), breadcrumbSchema(siteUrl, [['Termine', canonical]])]}
      >
        <PageIntro
          eyebrow="Männerkreis im Raum Straubing"
          title="Termine und Anmeldung"
          lead={
            <>
              Wir treffen uns im Raum {site.geo.locality} etwa alle zwei bis vier Wochen. Plane für den Abend zwei bis drei Stunden ein. Du kannst ohne
              Vorerfahrung kommen und vorab nachlesen,{' '}
              <a class={link} href="/#abend">
                wie ein Abend im Männerkreis abläuft
              </a>
              .
            </>
          }
        />

        {/* The dates are what this page is for; the notification stands beside them, smaller. */}
        <EventList events={events} />

        <Faq anchor="fragen-zum-termin" title="Fragen zu Termin und Anmeldung" ground="alt" cut="up">
          <AccordionItem question="Wann findet der nächste Männerkreis statt?">
            Die feststehenden Termine findest du oben. Über neue Abende informiere ich per E-Mail und in der WhatsApp-Gruppe.
          </AccordionItem>
          <AccordionItem question="Wie melde ich mich an?">
            Öffne den Termin, zu dem du kommen möchtest. Wenn noch ein Platz frei ist, trägst du deinen Namen und deine E-Mail-Adresse ein. Danach bekommst du
            eine Bestätigung per E-Mail.
          </AccordionItem>
          <AccordionItem question="Was kostet die Teilnahme?">
            Du kannst am Abend etwas spenden. Wie viel du gibst, entscheidest du selbst. Hinweise zum Beitrag findest du beim jeweiligen Termin.
          </AccordionItem>
          <AccordionItem question="Wo genau findet der Männerkreis statt?">
            Der Treffpunkt steht beim jeweiligen Termin. Dort findest du die Adresse und Hinweise zur Anfahrt, schon bevor du dich anmeldest.
          </AccordionItem>
          <AccordionItem question="Kann ich allein kommen?">Ja. Viele kommen beim ersten Mal allein und lernen die anderen erst vor Ort kennen.</AccordionItem>
          <AccordionItem question="Gibt es Atemübungen oder Meditation?">
            Manchmal beginnen wir mit einer kurzen Atemübung oder sitzen einen Moment still. Ich leite die Übung an. Du kannst mitmachen oder einfach sitzen
            bleiben.
          </AccordionItem>
        </Faq>

        <LinkBand
          ground="default"
          title="Vor deinem ersten Abend"
          titleId="mehr-title"
          items={[
            { href: '/#abend', title: 'Ablauf eines Männerkreises', text: 'Von der ersten Runde bis zum Abschluss.' },
            { href: '/warum-ich-den-maennerkreis-leite', title: 'Warum ich den Männerkreis leite', text: 'Wie der Kreis in Straubing entstanden ist.' },
            { href: '/#stimmen', title: 'Erfahrungen aus dem Männerkreis', text: 'Was Teilnehmer nach einem Treffen geschrieben haben.' },
          ]}
        />
      </SiteLayout>
    )
  },
})

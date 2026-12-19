/** `/`: the circle in one page, from the statement and the next evening to the questions and the dates by mail. */
import { asc, desc, eq, sql } from 'drizzle-orm'

import site from '@data/site.json'
import { eventSeriesSchema } from '@lib/event-seo'
import { db } from '@server/db/client'
import { readSchedule } from '@server/db/queries'
import { testimonials } from '@server/db/schema'

import Agreement from '@components/site/blocks/Agreement'
import Agreements from '@components/site/blocks/Agreements'
import Breath from '@components/site/blocks/Breath'
import Fact from '@components/site/blocks/Fact'
import Facts from '@components/site/blocks/Facts'
import Faq from '@components/site/blocks/Faq'
import Hero from '@components/site/blocks/Hero'
import JourneyStep from '@components/site/blocks/JourneyStep'
import JourneySteps from '@components/site/blocks/JourneySteps'
import Moderator from '@components/site/blocks/Moderator'
import Newsletter from '@components/site/blocks/Newsletter'
import NextEvening from '@components/site/blocks/NextEvening'
import NotRequired from '@components/site/blocks/NotRequired'
import NotRequiredItem from '@components/site/blocks/NotRequiredItem'
import Term from '@components/site/blocks/Term'
import Testimonials, { type TestimonialDTO } from '@components/site/blocks/Testimonials'
import AccordionItem from '@components/site/ui/AccordionItem'
import SiteLayout from '@layouts/SiteLayout'

import { page } from '../http/route'

/**
 * Published voices in curated order, newest first; null when they cannot be read (the
 * page then renders without them and is not cached).
 */
const readPublishedTestimonials = (): TestimonialDTO[] | null => {
  try {
    return db()
      .select({ quote: testimonials.quote, author_name: testimonials.author_name, role: testimonials.role })
      .from(testimonials)
      .where(eq(testimonials.is_published, true))
      .orderBy(asc(testimonials.sort_order), desc(sql`coalesce(${testimonials.published_at}, ${testimonials.created_at})`))
      .limit(200)
      .all()
      .map((row) => ({ quote: row.quote, author: row.author_name.trim() || null, role: row.role.trim() || null }))
  } catch (err) {
    // eslint-disable-next-line no-console
    console.error('[testimonials] read failed', String(err))

    return null
  }
}

export default page({
  sitemap: true,

  view(ctx) {
    // Rendered on a route-cache miss; actions purge the cache when the data changes.
    const events = readSchedule()
    const voices = readPublishedTestimonials()

    if (!events) ctx.status = 503

    // A partial page is shown, but never stored.
    if (events && voices) {
      ctx.publicCache = true
    } else {
      ctx.headers.set('Cache-Control', 'no-store')
    }

    return (
      <SiteLayout
        title="Männerkreis in Straubing | Männerkreis Niederbayern"
        description="Beim Männerkreis in Straubing sprechen wir über das, was uns gerade beschäftigt. Du kannst erst mal zuhören. Alle zwei bis vier Wochen auf Spendenbasis."
        schemas={[eventSeriesSchema(ctx.site)]}
      >
        <Hero
          primary={{ href: '/event', label: 'Termine ansehen' }}
          secondary={{ href: '#abend', label: 'So läuft ein Abend' }}
          breathLink="#atmen"
          title={
            <>
              Einer redet.
              <br />
              Die anderen
              <br />
              hören zu.
            </>
          }
        >
          Beim Männerkreis im Raum Straubing reden wir darüber, was uns gerade beschäftigt. Wenn du erzählst, lassen wir dich ausreden. Wenn du erst mal zuhören
          willst, ist das genauso in Ordnung.
        </Hero>

        <NextEvening events={events} />

        <Facts>
          <Fact label="Treffpunkt" value={<>Raum {site.geo.locality}</>}>
            Adresse und Anfahrt stehen beim Termin.
          </Fact>
          <Fact label="Rhythmus" value="Alle 2 bis 4 Wochen">
            Du meldest dich für einzelne Abende an.
          </Fact>
          <Fact label="Dauer" value="2 bis 3 Stunden" />
          <Fact label="Beitrag" value="Auf Spendenbasis">
            Du entscheidest, wie viel du gibst.
          </Fact>
        </Facts>

        <NotRequired anchor="musst-du-nicht" title="Das musst du nicht">
          <NotRequiredItem title="Etwas erzählen" indent={0}>
            Du kannst den ganzen Abend zuhören. Wenn du dran bist, kannst du einfach weitergeben.
          </NotRequiredItem>
          <NotRequiredItem title="Vorerfahrung haben" indent={14}>
            Ich erkläre den Ablauf vor Ort. Du kannst ohne Vorbereitung kommen.
          </NotRequiredItem>
          <NotRequiredItem title="Bei Übungen mitmachen" indent={5}>
            Bei den Atem- und Körperübungen entscheidest du jedes Mal, ob du mitmachst.
          </NotRequiredItem>
          <NotRequiredItem title="An etwas glauben" indent={22}>
            Du entscheidest selbst, was Mannsein für dich bedeutet.
          </NotRequiredItem>
          <NotRequiredItem title="Mitglied werden" indent={9}>
            Deine Anmeldung gilt für den Abend, den du ausgesucht hast.
          </NotRequiredItem>
          <NotRequiredItem title="Jemanden kennen" indent={17}>
            Viele kommen beim ersten Mal allein. Du lernst mich und die anderen vor Ort kennen.
          </NotRequiredItem>
        </NotRequired>

        <JourneySteps
          anchor="abend"
          title="So läuft ein Abend"
          subtitle="Worüber wir an einem Abend sprechen, ergibt sich aus dem, was die Männer in der ersten Runde erzählen."
          steps={
            <>
              <JourneyStep number={1} title="Ankommen">
                Wir setzen uns in den Kreis. Ich gehe mit euch die Absprachen durch. Oft nehmen wir uns einen Moment, um ruhig zu atmen.
              </JourneyStep>
              <JourneyStep number={2} title="Erste Runde">
                Jeder kommt einmal dran. Du kannst erzählen, wie es dir gerade geht, oder die Runde weitergeben.
              </JourneyStep>
              <JourneyStep number={3} title="Zeit für ein Thema">
                Wenn einer länger bei etwas bleiben möchte, nehmen wir uns Zeit dafür. Rat geben wir erst, wenn jemand darum bittet.
              </JourneyStep>
              <JourneyStep number={4} title="Abschlussrunde">
                In der letzten Runde kannst du sagen, was du aus dem Gespräch mitnimmst.
              </JourneyStep>
            </>
          }
        />

        <Breath
          anchor="atmen"
          title="Atemübungen im Männerkreis"
          note="Du kannst bei der Übung mitmachen oder einfach sitzen bleiben."
          byline={'Andy, Teilnehmer seit Okt.\u00a02024'}
          points={
            <>
              <li>Manchmal bleiben wir einen Moment still oder richten die Aufmerksamkeit darauf, wie wir gerade sitzen.</li>
              <li>Ich sage vorher, was wir machen.</li>
            </>
          }
          quote="„Ich schätze und mag seine Atemarbeit. Der Kreis findet sich dadurch schnell mit dem nötigen Abstand zum Alltag ein.“"
        >
          Vor der ersten Gesprächsrunde leite ich oft eine kurze Übung an. Du kannst zum Beispiel die Füße auf den Boden stellen und merken, wie du gerade
          atmest.
        </Breath>

        <Agreements
          anchor="grundregeln"
          title="Grundregeln"
          intro="Vor der ersten Runde frage ich jeden, ob diese Absprachen für ihn passen."
          terms={
            <>
              <Term title="Wer den Abend leitet">Zu Beginn frage ich, ob alle damit einverstanden sind, dass ich den Kreis leite.</Term>
              <Term title="Wo der Kreis an seine Grenzen kommt">
                Der Männerkreis ersetzt keine Therapie. Wenn es nötig ist, verweise ich an eine therapeutische Fachperson.
              </Term>
              <Term title="Was ich online teile">Ich frage um Erlaubnis, bevor ich online von unserer Arbeit im Männerkreis berichte.</Term>
            </>
          }
        >
          <Agreement letter="C" title="Vertraulichkeit" english="Confidentiality">
            Wir sagen einander zu, Persönliches aus der Runde für uns zu behalten. Dafür ist jeder selbst verantwortlich.
          </Agreement>
          <Agreement letter="H" title="Ehrlichkeit" english="Honesty">
            Wenn du sprichst, sag, wie es dir gerade geht. Ein „Heute höre ich lieber zu“ reicht auch.
          </Agreement>
          <Agreement letter="A" title="Akzeptanz" english="Acceptance">
            Hör dem anderen zu, auch wenn du es anders siehst. Lass seine Erfahrung stehen.
          </Agreement>
          <Agreement letter="O" title="Eigenverantwortung" english="Ownership">
            Erzähl von dir und davon, was du selbst erlebt hast.
          </Agreement>
          <Agreement letter="S" title="Heilig" english="Sacred">
            Wir nehmen uns die Zeit füreinander und behandeln einander mit Respekt, auch wenn es gerade still oder unangenehm wird.
          </Agreement>
        </Agreements>

        <Moderator anchor="markus" title="Ich bin Markus Sommer">
          <p>
            Ich bin in Niederbayern geboren. Im Raum Straubing hat mir eine Runde gefehlt, in der Männer über Dinge reden können, die sie sonst mit sich selbst
            ausmachen. Deshalb habe ich den Männerkreis gegründet.
          </p>
          <p>Ich leite die Abende. Ich achte darauf, dass jeder zu Wort kommen kann und dass wir ihn ausreden lassen.</p>
        </Moderator>

        <Testimonials
          items={voices}
          anchor="stimmen"
          title="Erfahrungen aus dem Männerkreis"
          linkUrl="/teile-deine-erfahrung"
          linkLabel="Schreib, wie du den Abend erlebt hast"
          errorText="Die Erfahrungsberichte laden gerade nicht. Versuch es später noch einmal."
        />

        <Faq anchor="fragen" title="Fragen zum Männerkreis" ground="alt" cut="up">
          <AccordionItem question="Was ist ein Männerkreis?">
            Ein Männerkreis ist eine Runde, in der sich Männer regelmäßig treffen und erzählen, was sie beschäftigt. Einer spricht, die anderen hören zu. Bei
            uns im Raum Straubing kannst du zu einzelnen Abenden kommen, auch wenn du noch nie bei einem Männerkreis warst.
          </AccordionItem>
          <AccordionItem question="Für wen ist der Männerkreis?">
            Du bist willkommen, wenn du dir persönliche Gespräche mit anderen Männern wünschst. Das gilt unabhängig von Alter, Herkunft, Glauben, Beruf oder
            sexueller Orientierung. Voraussetzung ist, dass du zuhörst und die anderen respektvoll behandelst.
          </AccordionItem>
          <AccordionItem question="Wie melde ich mich an?">
            Such dir bei den Terminen einen Abend mit einem freien Platz aus. Für die Anmeldung gibst du deinen Namen und deine E-Mail-Adresse an. Die
            Bestätigung schicke ich dir per E-Mail.
          </AccordionItem>
          <AccordionItem question="Wo genau treffen wir uns?">
            Im Raum Straubing in Niederbayern. Auf der Terminseite findest du die genaue Adresse und Hinweise zur Anfahrt.
          </AccordionItem>
          <AccordionItem question="Gibt es Körperkontakt?">
            Manchmal schließen wir den Abend im Stehen Schulter an Schulter ab. Ich frage vorher, ob das für alle passt. Du kannst jederzeit Nein sagen und
            einfach daneben stehen.
          </AccordionItem>
        </Faq>

        <Newsletter
          title="Neue Termine per E-Mail"
          text="Ich schreibe dir, sobald ein neuer Termin feststeht. Der Verteiler ist nur für Termine da."
          whatsappText="Für den Austausch zwischen den Treffen gibt es die"
          whatsappLabel="WhatsApp-Gruppe"
          whatsappLink={site.whatsappCommunityLink}
          location="home-newsletter"
        />
      </SiteLayout>
    )
  },
})

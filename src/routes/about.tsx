/** `/warum-ich-den-maennerkreis-leite`: the host in his own words, why he started the circle and how he leads it. */
import { breadcrumbSchema } from '@lib/event-seo'
import { assetUrl } from '@lib/assets'
import { canonicalUrl } from '@lib/canonical'

import Container from '@components/shared/Container'
import Cta from '@components/site/blocks/Cta'
import Faq from '@components/site/blocks/Faq'
import PageIntro from '@components/site/PageIntro'
import AccordionItem from '@components/site/ui/AccordionItem'
import Prose from '@components/site/ui/Prose'
import SiteLayout from '@layouts/SiteLayout'

import { page } from '../http/route'

const headline = 'Warum ich den Männerkreis leite'
const description = 'Warum Markus Sommer in Straubing einen Männerkreis gegründet hat und wie er dafür sorgt, dass jeder in der Runde ausreden kann.'
const modifiedTime = '2026-12-03'

export default page({
  sitemap: true,

  view(ctx) {
    const siteUrl = ctx.site
    const canonical = canonicalUrl(siteUrl, ctx.url.pathname)

    // Pre-sized files with a written `srcset` (no build-time image pipeline).
    const photo = (width: number): string => assetUrl(`images/markus-sommer-${width}.avif`)

    return (
      <SiteLayout
        title={`${headline} | Markus Sommer, Straubing`}
        description={description}
        ogTitle={headline}
        ogType="article"
        ogImage="/images/og-markus.png?v=13"
        ogImageAlt="Markus Sommer auf einem Felsen mit Blick über die Hügel"
        publishedTime="2026-06-20"
        modifiedTime={modifiedTime}
        schemas={[
          breadcrumbSchema(siteUrl, [[headline, canonical]]),
          {
            '@context': 'https://schema.org',
            '@type': 'Article',
            '@id': `${canonical}#article`,
            url: canonical,
            mainEntityOfPage: canonical,
            headline,
            description,
            image: new URL('/images/og-markus.png?v=13', siteUrl).href,
            inLanguage: 'de-DE',
            datePublished: '2026-06-20',
            dateModified: modifiedTime,
            author: { '@id': `${siteUrl.origin}/#markus` },
            publisher: { '@id': `${siteUrl.origin}/#organization` },
            isPartOf: { '@id': `${siteUrl.origin}/#website` },
            about: { '@id': `${siteUrl.origin}/#organization` },
          },
        ]}
      >
        <PageIntro
          id="anfang"
          titleId="anfang-title"
          eyebrow="Markus Sommer"
          title={headline}
          lead={
            <>
              Ich wollte im Raum Straubing eine Runde, in der ich mit anderen Männern auch dann reden kann, wenn ich selbst noch keine Antwort habe. Darum habe
              ich den Männerkreis gegründet.
            </>
          }
        />
        <section class="py-section">
          <Container class="grid gap-x-16 gap-y-10 lg:grid-cols-12">
            <Prose class="lg:col-span-7">
              <h2 id="warum-mir-diese-gespr-che-wichtig-sind">Was wir oft mit uns selbst ausmachen</h2>
              <p>
                Ich bin in Niederbayern geboren. Viele von uns haben gelernt, ihre Probleme selbst zu lösen und weiterzumachen. Auf Dauer kann das einsam
                werden. Mir tut es gut, unter Männern etwas laut auszusprechen, auch wenn ich noch nach den richtigen Worten suche.
              </p>
              <h2 id="vielleicht-bist-du-unsicher">Wie ich einen Abend eröffne</h2>
              <p>
                Vor dem ersten Abend fragen sich viele, ob sie vor der ganzen Runde über sich reden müssen. Ich erkläre den Ablauf gleich am Anfang. Dann klären
                wir gemeinsam unsere Absprachen. Dazu gehört, dass Persönliches in der Runde bleibt.
              </p>
              <h2 id="haltung">Wie wir einander zuhören</h2>
              <p>
                Wenn einer sagt, dass ihm gerade alles über den Kopf wächst, will ich erst mal hören, wie es ihm damit geht. Wer so etwas kennt, kann danach von
                sich erzählen. Ob dir das für deine eigene Situation hilft, entscheidest du selbst.
              </p>
              <p>Wenn dir mitten im Satz die Worte fehlen, warten wir. Du kannst einen Atemzug nehmen und weitersprechen, wenn dir danach ist.</p>
              <h2 id="der-kreis-bleibt-einfach">Warum ich Atemübungen anleite</h2>
              <p>
                Wenn ich draußen bin und auf meinen Atem achte, komme ich leichter zur Ruhe. Im Kreis probieren wir manchmal etwas Ähnliches. Ich bitte dich
                etwa, die Füße auf dem Boden zu spüren. Ich erkläre die Übung vorher und du entscheidest, ob du mitmachst.
              </p>
              <h2 id="wenn-du-zum-ersten-mal-kommst">Wenn du zum ersten Mal kommst</h2>
              <p>
                Du kannst dich für einen einzelnen Abend anmelden und dir anschauen, wie wir miteinander reden. Du brauchst weder Erfahrung noch ein Thema für
                die Runde. Zuhören reicht.
              </p>
            </Prose>
            <figure class="lg:col-span-5">
              <img
                src={photo(800)}
                srcset={`${photo(480)} 480w, ${photo(800)} 800w, ${photo(1024)} 1024w`}
                sizes="(min-width: 80rem) 30rem, (min-width: 64rem) 40vw, 100vw"
                alt="Markus Sommer sitzt im Abendlicht auf einem Felsen und schaut über bewaldete Hügel."
                width="800"
                height="800"
                loading="eager"
                fetchpriority="high"
                decoding="async"
                class="cut-lg aspect-square w-full object-cover lg:sticky lg:top-(--spacing-clearance)"
              />
            </figure>
          </Container>
        </section>
        <Faq anchor="fragen" title="Fragen zu meiner Rolle" ground="alt" cut="up">
          <AccordionItem question="Muss ich dich vorher kennen?">
            Nein. Wenn bei einem Termin ein Platz frei ist, kannst du dich direkt anmelden. Wir lernen uns an dem Abend kennen.
          </AccordionItem>
          <AccordionItem question="Was ist deine Aufgabe in der Runde?">
            Ich führe durch den Abend und achte darauf, dass jeder ausreden kann. Was du erzählen möchtest, liegt bei dir.
          </AccordionItem>
          <AccordionItem question="Kann ich dir vor dem ersten Abend eine Frage stellen?">
            Ja, schreib mir an <a href="mailto:hallo@mens-circle.de">hallo@mens-circle.de</a>.
          </AccordionItem>
        </Faq>
        <Cta title="Der nächste Männerkreis im Raum Straubing" buttonText="Termine ansehen" buttonLink="/event" />
      </SiteLayout>
    )
  },
})

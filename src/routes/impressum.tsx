/** `/impressum`: who runs the site, as the law asks. */
import Container from '@components/shared/Container'
import PageIntro from '@components/site/PageIntro'
import Prose from '@components/site/ui/Prose'
import SiteLayout from '@layouts/SiteLayout'

import { page } from '../http/route'

export default page({
  sitemap: true,

  view: () => (
    <SiteLayout title="Impressum | Männerkreis Niederbayern" description="Anbieter, Kontakt und rechtliche Angaben zum Männerkreis Niederbayern.">
      <PageIntro title="Impressum" />
      <Container class="py-section">
        <Prose width="column">
          <p>Angaben gemäß § 5 DDG</p>
          <p>
            Markus Sommer
            <br />
            Ahornstraße 15
            <br />
            94369 Rain
            <br />
            Deutschland
          </p>
          <h2>Kontakt</h2>
          <p>
            E-Mail: <a href="mailto:hallo@mens-circle.de">hallo@mens-circle.de</a>
          </p>
          <h2>Verantwortlich für den Inhalt nach § 18 Abs. 2 MStV</h2>
          <p>
            Markus Sommer
            <br />
            Ahornstraße 15
            <br />
            94369 Rain
            <br />
            Deutschland
          </p>
          <h2>Verbraucherstreitbeilegung</h2>
          <p>Ich bin nicht verpflichtet und nicht bereit, an Streitbeilegungsverfahren vor einer Verbraucherschlichtungsstelle teilzunehmen.</p>
          <h2>Haftung für Inhalte</h2>
          <p>
            Ich erstelle die Inhalte dieser Website mit Sorgfalt. Für ihre Richtigkeit, Vollständigkeit und Aktualität übernehme ich keine Gewähr. Für meine
            eigenen Inhalte bin ich als Diensteanbieter nach den allgemeinen Gesetzen verantwortlich.
          </p>
          <h2>Haftung für Links</h2>
          <p>
            Für Inhalte verlinkter Websites ist der jeweilige Anbieter oder Betreiber verantwortlich. Ich habe auf diese Inhalte keinen Einfluss. Wenn ich von
            einer Rechtsverletzung erfahre, entferne ich den betreffenden Link.
          </p>
          <h2>Urheberrecht</h2>
          <p>
            Die von mir erstellten Inhalte und Werke unterliegen dem deutschen Urheberrecht. Wer sie außerhalb der Grenzen des Urheberrechts vervielfältigen,
            bearbeiten, verbreiten oder anderweitig verwerten möchte, braucht vorab die schriftliche Zustimmung des jeweiligen Rechteinhabers.
          </p>
          <h2>Hinweis zum Angebot</h2>
          <p>
            Im Männerkreis sprechen wir darüber, was uns persönlich beschäftigt. Der Kreis ersetzt keine Psychotherapie, ärztliche Behandlung oder medizinische
            Beratung.
          </p>
        </Prose>
      </Container>
    </SiteLayout>
  ),
})

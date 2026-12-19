/** `/datenschutz`: what the site and the circle do with personal data. */
import { DEFAULT_RETENTION_DAYS as DAYS } from '@features/registrations/registration'

import Container from '@components/shared/Container'
import PageIntro from '@components/site/PageIntro'
import Prose from '@components/site/ui/Prose'
import SiteLayout from '@layouts/SiteLayout'

import { page } from '../http/route'

export default page({
  sitemap: true,

  view: () => (
    <SiteLayout
      title="Datenschutz | Männerkreis Niederbayern"
      description="Welche Daten der Männerkreis bei Websitebesuch, Anmeldung und Termin-E-Mails verarbeitet, wann sie gelöscht werden und welche Rechte du hast."
    >
      <PageIntro title={'Datenschutz\u00ADerklärung'} />
      <Container class="py-section">
        <Prose width="column">
          <p>
            <strong>Stand: 6. November 2026</strong>
          </p>
          <p>
            Hier steht, welche personenbezogenen Daten ich beim Besuch der Website und bei Angeboten des Männerkreises Niederbayern verarbeite. Du erfährst,
            wofür ich sie brauche und welche Rechte du hast.
          </p>
          <h2>1. Verantwortlicher</h2>
          <p>
            Markus Sommer
            <br />
            Ahornstraße 15
            <br />
            94369 Rain
            <br />
            Deutschland
            <br />
            E-Mail: hallo@mens-circle.de
          </p>
          <p>Ich habe keinen Datenschutzbeauftragten bestellt. Nach aktueller Einschätzung bin ich dazu gesetzlich nicht verpflichtet.</p>
          <h2>2. Allgemeines zur Datenverarbeitung</h2>
          <p>
            Ich verarbeite personenbezogene Daten nur, soweit dies für den Betrieb dieser Website, die Durchführung des Männerkreises, die Kommunikation mit dir
            oder die Erfüllung rechtlicher Pflichten erforderlich ist. Personenbezogene Daten sind alle Informationen, die sich auf eine identifizierte oder
            identifizierbare Person beziehen, zum Beispiel Name, E-Mail-Adresse, Telefonnummer oder Inhalte deiner Nachricht.
          </p>
          <p>
            Die Verarbeitung erfolgt insbesondere auf Grundlage von Art. 6 Abs. 1 lit. b DSGVO, wenn sie für vorvertragliche Maßnahmen oder die Durchführung
            einer Teilnahme erforderlich ist, auf Grundlage von Art. 6 Abs. 1 lit. f DSGVO, wenn ein berechtigtes Interesse am sicheren und funktionierenden
            Betrieb des Angebots besteht, sowie auf Grundlage von Art. 6 Abs. 1 lit. a DSGVO, wenn du eine Einwilligung erteilst.
          </p>
          <h2>3. Hosting und technischer Betrieb</h2>
          <p>
            Die Website läuft in einem Docker-Container auf einem virtuellen Server (VPS) bei der Contabo GmbH, Aschauer Straße 32a, 81549 München, Deutschland.
          </p>
          <p>
            Beim Aufruf verarbeitet der Server die Verbindungsdaten, die er braucht, um die Seite an dein Gerät zu senden. Dazu kann deine IP-Adresse gehören.
            Dauerhafte Zugriffsprotokolle sind nach aktueller Konfiguration deaktiviert.
          </p>
          <p>
            Vor dem Server liegt das Netzwerk von Cloudflare (Cloudflare, Inc., 101 Townsend St., San Francisco, CA 94107, USA). Jeder Aufruf der Website läuft
            über Cloudflare, das die Verbindung verschlüsselt, die Seiten ausliefert und Angriffe abwehrt. Dabei verarbeitet Cloudflare deine IP-Adresse und die
            technischen Angaben deiner Anfrage. Cloudflare ist unter dem EU-US Data Privacy Framework zertifiziert; die Verarbeitung erfolgt auf Grundlage eines
            Vertrags zur Auftragsverarbeitung.
          </p>
          <p>Rechtsgrundlage ist Art. 6 Abs. 1 lit. f DSGVO. Mein berechtigtes Interesse liegt im sicheren, stabilen und fehlerfreien Betrieb der Website.</p>
          <h2>4. Verschlüsselung</h2>
          <p>
            Diese Website nutzt eine Transportverschlüsselung (SSL/TLS), sofern sie über HTTPS aufgerufen wird. Dadurch werden Daten, die du über die Website
            übermittelst, besser vor dem Mitlesen durch Dritte geschützt. Eine lückenlose Sicherheit der Datenübertragung im Internet kann dennoch nicht
            garantiert werden.
          </p>
          <h2>5. Webanalyse mit Umami</h2>
          <p>
            Mit Umami sehe ich, welche Seiten aufgerufen werden. Die Statistik hilft mir, die Website zu verbessern. Umami läuft auf meinem eigenen Server unter
            va.letsbenow.de.
          </p>
          <p>
            Nach aktueller Konfiguration arbeitet Umami ohne Tracking-Cookies und ohne personenbezogene Nutzerprofile. Erfasst werden nur statistische
            Informationen, zum Beispiel:
          </p>
          <ul>
            <li>Seitenaufrufe</li>
            <li>Verweisquelle (Referrer)</li>
            <li>ungefährer Standort, zum Beispiel Land oder Region</li>
            <li>Gerätetyp, Browser und Betriebssystem</li>
          </ul>
          <p>
            IP-Adressen werden nicht dauerhaft zur Identifikation einzelner Besucher gespeichert. Eine Zusammenführung mit anderen Datenquellen findet nicht
            statt.
          </p>
          <p>
            Rechtsgrundlage ist Art. 6 Abs. 1 lit. f DSGVO. Mein berechtigtes Interesse liegt in der Reichweitenmessung und Verbesserung des Webangebots. Da
            keine Tracking-Cookies oder vergleichbaren Marketing-Technologien eingesetzt werden, ist hierfür nach aktueller Einschätzung keine
            Cookie-Einwilligung erforderlich.
          </p>
          <h2>6. Kontaktaufnahme per E-Mail</h2>
          <p>
            Wenn du mir schreibst, nutze ich deine E-Mail-Adresse, deinen Namen und den Inhalt deiner Nachricht, um dir zu antworten und deine Anfrage zu
            bearbeiten.
          </p>
          <p>
            Rechtsgrundlage ist Art. 6 Abs. 1 lit. b DSGVO, sofern deine Anfrage mit einer möglichen oder bestehenden Teilnahme zusammenhängt, sowie Art. 6 Abs.
            1 lit. f DSGVO für allgemeine Anfragen.
          </p>
          <p>
            Ich lösche die Daten, sobald deine Anfrage erledigt ist. Ich speichere sie länger, falls gesetzliche Aufbewahrungspflichten oder berechtigte
            Interessen eine weitere Speicherung erfordern.
          </p>
          <h2>7. Anmeldung und Teilnahme am Männerkreis</h2>
          <p>
            Wenn du dich für einen Männerkreis oder eine andere Veranstaltung anmeldest, verarbeite ich die Angaben aus deiner Anmeldung. Dazu können
            insbesondere folgende Daten gehören:
          </p>
          <ul>
            <li>Name</li>
            <li>E-Mail-Adresse</li>
            <li>Telefonnummer, falls angegeben</li>
            <li>gewählter Termin</li>
            <li>Nachrichten oder Hinweise, die du freiwillig übermittelst</li>
          </ul>
          <p>
            Mit diesen Angaben bearbeite ich deine Anmeldung und verwalte deinen Platz. Ich nutze sie auch, um dich über den Termin zu informieren und den Abend
            vorzubereiten.
          </p>
          <p>
            Rechtsgrundlage ist Art. 6 Abs. 1 lit. b DSGVO. Soweit du freiwillig besondere persönliche Informationen mitteilst, zum Beispiel zu deiner
            Lebenssituation, Gesundheit oder aktuellen Belastung, verarbeite ich diese nur, soweit dies für die Einschätzung und Durchführung deiner Teilnahme
            erforderlich ist oder du sie ausdrücklich freiwillig mitteilst. Bitte sende keine sensiblen Informationen, die für die Anmeldung nicht notwendig
            sind.
          </p>
          <p>
            Die E-Mails zu deiner Anmeldung (Bestätigung und Erinnerung am Vorabend) verschickt diese Website über listmonk auf meinem eigenen Server. Deine
            Adresse wird dabei nicht in den Verteiler aufgenommen. Jede dieser E-Mails enthält einen Link, mit dem du deine Anmeldung selbst absagen kannst.
          </p>
          <p>
            {DAYS} Tage nach dem Termin werden dein Name, deine E-Mail-Adresse und deine Telefonnummer gelöscht. Die Datensicherungen der Datenbank werden nach
            höchstens 30 Tagen überschrieben, sodass gelöschte Angaben spätestens dann auch dort verschwinden.
          </p>
          <h2>8. Termin-Informationen per E-Mail</h2>
          <p>
            Wenn du neue Termine per E-Mail erhalten willst, speichere ich dafür deine E-Mail-Adresse. Über den Verteiler verschicke ich nur
            Termin-Informationen. Du wirst erst eingetragen, wenn du den Link in der Bestätigungs-E-Mail anklickst. Der Verteiler läuft mit listmonk auf meinem
            eigenen Server.
          </p>
          <p>
            Rechtsgrundlage ist deine Einwilligung nach Art. 6 Abs. 1 lit. a DSGVO. Du kannst deine Einwilligung jederzeit mit Wirkung für die Zukunft
            widerrufen, zum Beispiel per E-Mail an hallo@mens-circle.de. Nach dem Widerruf wird deine E-Mail-Adresse aus dem Verteiler gelöscht, sofern keine
            andere Rechtsgrundlage für eine weitere Speicherung besteht.
          </p>
          <h2>9. Erfahrungen teilen</h2>
          <p>
            Wenn du über das Formular zum Teilen deiner Erfahrung einen Text einsendest, speichere ich ihn zusammen mit dem Namen und der ergänzenden Angabe,
            falls du sie einträgst. Ich frage keine E-Mail-Adresse ab. Ich lese den Text vor der Veröffentlichung und verwende den Namen, den du angegeben hast.
          </p>
          <p>
            Rechtsgrundlage ist deine Einwilligung nach Art. 6 Abs. 1 lit. a DSGVO, die du jederzeit per E-Mail widerrufen kannst. Einen Text, den ich nicht
            veröffentliche oder wieder entferne, lösche ich vollständig.
          </p>
          <h2>10. Karte beim Termin</h2>
          <p>
            Auf der Seite eines Termins zeige ich den Treffpunkt auf einer Karte des BayernAtlas. Anbieter ist das Landesamt für Digitalisierung, Breitband und
            Vermessung (LDBV), Alexandrastraße 4, 80538 München. Die Karte wird erst geladen, wenn du auf der Seite bis in ihre Nähe scrollst. Dann lädt dein
            Browser ein Skript und die Karte von atlas.bayern.de, wobei deine IP-Adresse und die technischen Angaben deines Browsers an das LDBV übermittelt
            werden. Cookies setzt die Karte nach meiner Kenntnis nicht.
          </p>
          <p>Rechtsgrundlage ist Art. 6 Abs. 1 lit. f DSGVO. Mein berechtigtes Interesse liegt darin, dir den Weg zum Treffpunkt verständlich zu zeigen.</p>
          <h2>11. WhatsApp-Community</h2>
          <p>
            Auf der Website kann auf eine WhatsApp-Community oder WhatsApp-Gruppe hingewiesen werden. Wenn du WhatsApp nutzt oder einer Community beitrittst,
            gelten zusätzlich die Datenschutzbestimmungen von WhatsApp bzw. Meta. Dabei können Daten wie Telefonnummer, Profilname, Profilbild,
            Nachrichtenmetadaten und Nutzungsinformationen durch WhatsApp verarbeitet werden. Auf diese Verarbeitung habe ich keinen vollständigen Einfluss.
          </p>
          <p>Du entscheidest, ob du WhatsApp nutzt. Du erreichst mich auch per E-Mail.</p>
          <p>
            Rechtsgrundlage für meine Kommunikation mit dir über WhatsApp ist, soweit du diesen Kanal aktiv nutzt, Art. 6 Abs. 1 lit. a DSGVO bzw. Art. 6 Abs. 1
            lit. b DSGVO, wenn die Kommunikation im Zusammenhang mit deiner Teilnahme steht.
          </p>
          <h2>12. Cookies und ähnliche Technologien</h2>
          <p>
            Die öffentlichen Seiten und Formulare setzen keine Cookies. Wenn du unten auf der Website zwischen heller und dunkler Darstellung wechselst,
            speichert dein Browser die Auswahl auf deinem Gerät. Nur der geschützte Verwaltungsbereich setzt für die Anmeldung ein technisch notwendiges Cookie.
          </p>
          <p>
            Rechtsgrundlage für technisch notwendige Funktionen ist Art. 6 Abs. 1 lit. f DSGVO. Mein berechtigtes Interesse liegt im sicheren und
            nutzerfreundlichen Betrieb der Website.
          </p>
          <h2>13. Empfänger personenbezogener Daten</h2>
          <p>
            Personenbezogene Daten werden nur an Dritte weitergegeben, wenn dies für die Bereitstellung der Website, die Kommunikation, die Durchführung eines
            Termins oder zur Erfüllung gesetzlicher Pflichten erforderlich ist.
          </p>
          <p>
            Als technische Dienstleister sind Contabo GmbH (Hosting) und Cloudflare, Inc. (Auslieferung und Schutz der Website) beteiligt. Soweit Dienstleister
            personenbezogene Daten in meinem Auftrag verarbeiten, geschieht dies auf Grundlage eines Vertrags zur Auftragsverarbeitung nach Art. 28 DSGVO. Beim
            Laden der Karte erhält das LDBV deine IP-Adresse (siehe Abschnitt 10).
          </p>
          <h2>14. Speicherdauer</h2>
          <p>
            Ich speichere personenbezogene Daten nur so lange, wie es für den jeweiligen Zweck erforderlich ist. Danach werden die Daten gelöscht, sofern keine
            gesetzlichen Aufbewahrungspflichten, Nachweispflichten oder berechtigten Interessen an einer weiteren Speicherung bestehen.
          </p>
          <p>
            Anmeldedaten lösche ich {DAYS} Tage nach dem Termin. Kontaktanfragen lösche ich nach Abschluss der Kommunikation. Die Adresse im Verteiler für
            Termin-Informationen bleibt gespeichert, bis du dich abmeldest oder deine Einwilligung widerrufst. Datensicherungen werden nach höchstens 30 Tagen
            überschrieben.
          </p>
          <h2>15. Deine Rechte</h2>
          <p>Du hast nach der DSGVO insbesondere folgende Rechte:</p>
          <ul>
            <li>
              <strong>Auskunft</strong> über die zu deiner Person gespeicherten Daten (Art. 15 DSGVO)
            </li>
            <li>
              <strong>Berichtigung</strong> unrichtiger Daten (Art. 16 DSGVO)
            </li>
            <li>
              <strong>Löschung</strong> deiner Daten (Art. 17 DSGVO)
            </li>
            <li>
              <strong>Einschränkung der Verarbeitung</strong> (Art. 18 DSGVO)
            </li>
            <li>
              <strong>Datenübertragbarkeit</strong> (Art. 20 DSGVO)
            </li>
            <li>
              <strong>Widerspruch</strong> gegen bestimmte Verarbeitungen (Art. 21 DSGVO)
            </li>
            <li>
              <strong>Widerruf einer Einwilligung</strong> mit Wirkung für die Zukunft (Art. 7 Abs. 3 DSGVO)
            </li>
          </ul>
          <p>
            Wenn du eines dieser Rechte ausüben möchtest, schreib mir an <a href="mailto:hallo@mens-circle.de">hallo@mens-circle.de</a>.
          </p>
          <h2>16. Beschwerderecht bei einer Aufsichtsbehörde</h2>
          <p>
            Du hast außerdem das Recht, dich bei einer Datenschutz-Aufsichtsbehörde zu beschweren. Für nicht-öffentliche Stellen in Bayern ist regelmäßig
            zuständig:
          </p>
          <p>
            Bayerisches Landesamt für Datenschutzaufsicht (BayLDA)
            <br />
            Promenade 18
            <br />
            91522 Ansbach
            <br />
            Deutschland
          </p>
          <h2>17. Änderungen dieser Datenschutzerklärung</h2>
          <p>
            Ich kann diese Datenschutzerklärung anpassen, wenn sich technische, organisatorische oder rechtliche Rahmenbedingungen ändern. Die jeweils aktuelle
            Version findest du auf dieser Seite.
          </p>
        </Prose>
      </Container>
    </SiteLayout>
  ),
})

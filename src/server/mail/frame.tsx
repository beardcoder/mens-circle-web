/**
 * What every mail shares, as hono/jsx components: the document (the head, the dark
 * opening with word mark, label and title, the paper band for the body, a dark foot)
 * and the pieces more than one mail uses. One function per mail beside this file fills
 * in the body and says the same in a few lines of text. JSX escapes every value; only
 * Outlook's conditional comments and the style sheets go in as `raw()`.
 */
import { raw } from 'hono/html'
import type { Child, PropsWithChildren } from 'hono/jsx'

import site from '@data/site.json'
import type { EventRecord } from '@lib/event'
import { fullAddress } from '@lib/format'
import { formatDateLong, formatTimeRange } from '@lib/time'
import { config } from '@server/config'

export const SANS = "'Public Sans','Helvetica Neue',Helvetica,Arial,sans-serif"
export const DISPLAY = "'Big Shoulders Display','Arial Narrow',Arial,sans-serif"

/** The style of a body paragraph. */
export const PARAGRAPH = `margin:0 0 18px;font-family:${SANS};font-size:17px;line-height:1.65;color:#1a1d1c;`

/**
 * After the title: Outlook's settings and fallback faces, the web fonts for every other
 * client (from the site itself, never from a third party: no recipient's address leaves
 * our server), then the rules every client reads.
 */
const HEAD = raw(`<!--[if mso]>
<noscript><xml><o:OfficeDocumentSettings><o:PixelsPerInch>96</o:PixelsPerInch></o:OfficeDocumentSettings></xml></noscript>
<style>.em-serif { font-family: Georgia, serif !important; } .em-sans { font-family: Arial, sans-serif !important; }</style>
<![endif]-->
<!--[if !mso]><!-->
<style>
  @font-face { font-family:'Big Shoulders Display'; font-style:normal; font-weight:100 900; font-display:swap; src:url(https://mens-circle.de/fonts/mail/big-shoulders-display.woff2) format('woff2'); }
  /* Dates and counts stand on the line */
  .em-serif, .em-event__date { font-feature-settings:'lnum'; font-variant-numeric:lining-nums; }
  @font-face { font-family:'Public Sans'; font-style:normal; font-weight:100 900; font-display:swap; src:url(https://mens-circle.de/fonts/mail/public-sans.woff2) format('woff2'); }
</style>
<!--<![endif]-->
<style>
  body { margin:0 !important; padding:0 !important; width:100% !important; -webkit-text-size-adjust:100%; }
  table { border-collapse:collapse !important; }
  img { border:0; line-height:100%; outline:none; text-decoration:none; -ms-interpolation-mode:bicubic; }
  a { color:#1a1d1c; }
  a[x-apple-data-detectors] { color:inherit !important; text-decoration:none !important; font-size:inherit !important; font-family:inherit !important; font-weight:inherit !important; line-height:inherit !important; }
  .em-link { color:#1a1d1c !important; text-decoration:underline; text-underline-offset:3px; }
  @media only screen and (max-width:620px) {
    .em-sheet { width:100% !important; }
    .em-pad { padding-left:24px !important; padding-right:24px !important; }
    .em-display { font-size:36px !important; }
    .em-date { font-size:23px !important; }
    .em-key { width:84px !important; }
  }
</style>`)

const OFFICE = { 'xmlns:v': 'urn:schemas-microsoft-com:vml', 'xmlns:o': 'urn:schemas-microsoft-com:office:office' }

/** After the preview, so a client does not fill its line with the mail's first words. */
const PREVIEW_PAD = '\u2007\u034f'.repeat(6)

/** Outlook knows no `max-width`: it gets the 600px column as a table of its own. */
const COLUMN_OPEN = raw('<!--[if mso]><table role="presentation" width="600" cellpadding="0" cellspacing="0" border="0"><tr><td><![endif]-->')
const COLUMN_CLOSE = raw('<!--[if mso]></td></tr></table><![endif]-->')

/** No line longer than SMTP allows (998 characters): a break after each block, none inside Outlook's comments. */
const BLOCK_END = /<!--[\s\S]*?-->|<\/(?:head|title|style|p|h1|h2|ul|li|div|tr|table)>/g

const NBSP_DOT = '\u00a0\u00a0·\u00a0\u00a0'

/** A band: its ground runs from edge to edge, its content stands on the 600px column. */
const Band = ({ ground, padding, children }: PropsWithChildren<{ ground: string; padding: string }>) => (
  <tr>
    <td align="center" bgcolor={ground} style={`background-color:${ground};`}>
      {COLUMN_OPEN}
      <table role="presentation" class="em-sheet" width="600" cellpadding="0" cellspacing="0" border={0} style="width:600px;max-width:600px;">
        <tr>
          <td class="em-pad" style={`padding:${padding};`}>
            {children}
          </td>
        </tr>
      </table>
      {COLUMN_CLOSE}
    </td>
  </tr>
)

interface Mail {
  subject: string
  /** The first words, shown by mail clients beside the subject. */
  preview: string
  /** The small line above the title. */
  label: string
  title: string
  /** The paper band's content. */
  body: Child
  /** The dark band at the foot (`ParticipantFooter`, `AdminFooter`). */
  footer: Child
}

/** A whole mail as HTML: the opening on ink, the body on paper, then the foot. */
export const mailHtml = ({ subject, preview, label, title, body, footer }: Mail): string => {
  const html = String(
    <html lang="de" xmlns="http://www.w3.org/1999/xhtml" {...OFFICE}>
      <head>
        <meta charset="utf-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <meta http-equiv="X-UA-Compatible" content="IE=edge" />
        <meta name="color-scheme" content="light only" />
        <meta name="supported-color-schemes" content="light only" />
        <title>{subject}</title>
        {HEAD}
      </head>
      <body style="margin:0;padding:0;background-color:#efece6;">
        <div style="display:none;max-height:0;overflow:hidden;mso-hide:all;font-size:1px;line-height:1px;color:#efece6;opacity:0;">
          {preview}
          {PREVIEW_PAD}
        </div>
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border={0} style="background-color:#efece6;">
          {/* The opening, as on the site: the word mark, then label and title at poster size on the dark ground. */}
          <Band ground="#1a1d1c" padding="22px 40px 44px">
            <table role="presentation" cellpadding="0" cellspacing="0" border={0}>
              <tr>
                <td style="vertical-align:middle;">
                  <div class="em-serif" style={`font-family:${DISPLAY};font-size:21px;font-weight:800;line-height:1.2;color:#efece6;`}>
                    {site.siteName}
                  </div>
                </td>
              </tr>
            </table>
            <p class="em-sans" style={`margin:44px 0 12px;font-family:${SANS};font-size:14px;font-weight:600;line-height:1.3;color:#e78768;`}>
              {label}
            </p>
            <h1 class="em-display em-serif" style={`margin:0;font-family:${DISPLAY};font-size:50px;font-weight:800;line-height:1.02;color:#efece6;`}>
              {title}
            </h1>
          </Band>
          <Band ground="#efece6" padding="40px 40px 36px">
            {body}
          </Band>
          {footer}
        </table>
      </body>
    </html>,
  )

  return `<!doctype html>\n${html.replace(BLOCK_END, (end) => (end.startsWith('<!--') ? end : `${end}\n`))}`
}

/** The participant mails' foot: who we are, how to reach us, why this mail came. */
export const ParticipantFooter = ({ email }: { email: string }) => (
  <Band ground="#1a1d1c" padding="32px 40px 34px">
    <p class="em-serif" style={`margin:0;font-family:${DISPLAY};font-size:21px;font-weight:800;line-height:1.25;color:#efece6;`}>
      {site.siteName}
    </p>
    <p class="em-sans" style={`margin:10px 0 0;font-family:${SANS};font-size:14px;line-height:1.65;color:#abaaa5;`}>
      Wir treffen uns alle zwei bis vier Wochen im Raum Straubing. Ein Abend dauert zwei bis drei Stunden. Du kannst ohne Vorerfahrung kommen und selbst
      entscheiden, wie viel du spendest.
    </p>
    <p class="em-sans" style={`margin:16px 0 0;font-family:${SANS};font-size:14px;font-weight:600;line-height:1.5;`}>
      <a href="https://mens-circle.de" target="_blank" style="color:#e78768;text-decoration:none;">
        mens-circle.de
      </a>
      <span style="color:#abaaa5;">{NBSP_DOT}</span>
      <a href={`mailto:${site.contactEmail}`} target="_blank" style="color:#e78768;text-decoration:none;white-space:nowrap;">
        {site.contactEmail}
      </a>
    </p>
    <p
      class="em-sans"
      style={`margin:20px 0 0;padding-top:16px;border-top:1px solid #3c3e3c;font-family:${SANS};font-size:12px;line-height:1.6;color:#abaaa5;`}
    >
      Du hast dich mit {email} für diesen Abend angemeldet.
    </p>
    <p class="em-sans" style={`margin:10px 0 0;font-family:${SANS};font-size:12px;line-height:1.6;color:#abaaa5;`}>
      <a href="https://mens-circle.de/impressum" target="_blank" style="color:#efece6;text-decoration:underline;">
        Impressum
      </a>
      {NBSP_DOT}
      <a href="https://mens-circle.de/datenschutz" target="_blank" style="color:#efece6;text-decoration:underline;">
        Datenschutz
      </a>
    </p>
  </Band>
)

/** The host's notes carry only where they came from. */
export const AdminFooter = () => (
  <Band ground="#1a1d1c" padding="18px 40px 22px">
    <p class="em-sans" style={`margin:0;font-family:${SANS};font-size:12px;line-height:1.6;color:#abaaa5;`}>
      Automatische Benachrichtigung von{' '}
      <a href="https://mens-circle.de/admin" target="_blank" style="color:#e78768;text-decoration:none;">
        mens-circle.de
      </a>
    </p>
  </Band>
)

/** An underlined link in the body's ink. */
export const MailLink = ({ href, nowrap = false, children }: PropsWithChildren<{ href: string; nowrap?: boolean }>) => (
  <a href={href} class="em-link" style={`color:#1a1d1c;text-decoration:underline;text-underline-offset:3px;${nowrap ? 'white-space:nowrap;' : ''}`}>
    {children}
  </a>
)

/** The closing words and the host's name. */
export const SignOff = ({ children }: PropsWithChildren) => (
  <>
    <p class="em-sans" style={`margin:32px 0 0;font-family:${SANS};font-size:17px;line-height:1.5;color:#1a1d1c;`}>
      {children}
    </p>
    <p class="em-serif" style={`margin:4px 0 0;font-family:${DISPLAY};font-size:26px;font-weight:800;line-height:1.2;color:#1a1d1c;`}>
      Markus
    </p>
  </>
)

/** The host's address as a link, for a participant without a cancel link. */
export const ContactLink = () => (
  <MailLink href={`mailto:${site.contactEmail}`} nowrap>
    {site.contactEmail}
  </MailLink>
)

export const eventUrl = (ev: EventRecord): string => `${config.APP_URL}/event/${ev.slug}`

/** The pointer to the event page under the participant mails' details. */
export const EventPageLine = ({ ev }: { ev: EventRecord }) => (
  <p class="em-sans" style={`margin:0 0 18px;font-family:${SANS};font-size:15px;line-height:1.65;color:#565755;`}>
    Adresse und Anfahrt findest du auch auf der <MailLink href={eventUrl(ev)}>Seite des Termins</MailLink>.
  </p>
)

const Fact = ({ name, value, style = '' }: { name: string; value: string; style?: string }) =>
  value ? (
    <tr>
      <td
        width="96"
        class="em-key em-sans"
        style={`width:96px;padding:4px 12px 4px 0;vertical-align:top;font-family:${SANS};font-size:14px;line-height:24px;color:#565755;`}
      >
        {name}
      </td>
      <td class="em-sans" style={`padding:4px 0;vertical-align:top;font-family:${SANS};font-size:16px;line-height:24px;color:#1a1d1c;${style}`}>
        {value}
      </td>
    </tr>
  ) : null

/**
 * The date between two rules, with the facts a participant needs to come. The weekday
 * ("Donnerstag,") and the date ("26. November 2026") each keep to one line, so a
 * narrow mail breaks after the weekday.
 */
export const DateCard = ({ ev }: { ev: EventRecord }) => {
  const dateLong = formatDateLong(ev.event_date)
  const [weekday, ...rest] = dateLong.split(', ')
  const day = rest.join(', ')

  return (
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border={0} style="margin:6px 0 30px;">
      <tr>
        <td class="em-card" style="padding:22px 0 20px;border-top:1px solid #abaaa5;border-bottom:1px solid #abaaa5;">
          <p class="em-sans" style={`margin:0 0 10px;font-family:${SANS};font-size:14px;font-weight:600;line-height:1.3;color:#565755;`}>
            Dein Termin
          </p>
          <p class="em-date em-serif" style={`margin:0;font-family:${DISPLAY};font-size:26px;font-weight:800;line-height:1.25;color:#1a1d1c;`}>
            {day ? (
              <>
                <span style="white-space:nowrap;">{weekday},</span> <span style="white-space:nowrap;">{day}</span>
              </>
            ) : (
              dateLong
            )}
          </p>
          <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border={0} style="margin-top:18px;">
            <tr>
              <td style="padding-top:12px;border-top:1px solid #abaaa5;">
                <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border={0}>
                  <Fact name="Zeit" value={formatTimeRange(ev.start_time, ev.end_time)} />
                  <Fact name="Ort" value={ev.location} />
                  <Fact name="Adresse" value={fullAddress(ev)} />
                  <Fact name="Treffpunkt" value={ev.location_details} style="white-space:pre-line;" />
                  <Fact name="Beitrag" value={ev.cost_basis} />
                </table>
              </td>
            </tr>
          </table>
        </td>
      </tr>
    </table>
  )
}

/** The one action of a mail: square, as everything you press on the site. */
export const MailButton = ({ href, margin, children }: PropsWithChildren<{ href: string; margin: string }>) => (
  <table role="presentation" cellpadding="0" cellspacing="0" border={0} style={`margin:${margin};`}>
    <tr>
      <td bgcolor="#e2491b" style="background-color:#e2491b;">
        <a
          href={href}
          target="_blank"
          class="em-sans"
          style={`display:inline-block;padding:15px 28px;font-family:${SANS};font-size:16px;font-weight:600;line-height:1.1;color:#0b0d0c;text-decoration:none;`}
        >
          {children}
          {'\u00a0\u00a0→'}
        </a>
      </td>
    </tr>
  </table>
)

/** A text part: its lines, the ones that are `false` left out. */
export const lines = (...parts: Array<string | false>): string => parts.filter((part) => part !== false).join('\n')

/** The text part's facts: what the date card says. */
export const textDetail = (ev: EventRecord): string => {
  const timeRange = formatTimeRange(ev.start_time, ev.end_time)
  const address = fullAddress(ev)

  return lines(
    `${ev.title}: ${formatDateLong(ev.event_date)}${timeRange ? `, ${timeRange}` : ''}`,
    !!ev.location && `Ort: ${ev.location}`,
    !!address && `Adresse: ${address}`,
    !!ev.location_details && `Treffpunkt: ${ev.location_details}`,
    !!ev.cost_basis && `Beitrag: ${ev.cost_basis}`,
    `Terminseite: ${eventUrl(ev)}`,
  )
}

/** The text part's way out: the cancel link, else the host's address. */
export const cancelLine = (cancelUrl: string): string =>
  cancelUrl ? `Falls dir etwas dazwischenkommt, sag hier ab: ${cancelUrl}` : `Falls dir etwas dazwischenkommt, schreib mir an ${site.contactEmail}.`

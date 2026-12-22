/**
 * What every mail shares: the document head, the dark opening (word mark, label,
 * title), the paper band for the body and a dark footer. One function per mail beside
 * this file fills in the body and says the same in a few lines of text; the pieces
 * below are the ones more than one of them uses.
 */
import site from '@data/site.json'
import type { EventRecord } from '@lib/event'
import { fullAddress } from '@lib/format'
import { escapeHtml as e } from '@lib/html'
import { formatDateLong, formatTimeRange } from '@lib/time'
import { config } from '@server/config'

const BRAND = e(site.siteName)

/** The style of a body paragraph. */
export const PARAGRAPH = "margin:0 0 18px;font-family:'Public Sans','Helvetica Neue',Helvetica,Arial,sans-serif;font-size:17px;line-height:1.65;color:#1a1d1c;"

interface Frame {
  subject: string
  /** HTML, escaped: the first words, shown by mail clients beside the subject. */
  preview: string
  /** HTML, escaped: the small line above the title. */
  label: string
  /** HTML, escaped. */
  title: string
  /** HTML: the paper band's content. */
  body: string
  /** HTML: the dark band at the foot (`participantFooter`, `ADMIN_FOOTER`). */
  footer: string
}

export const mailHtml = (d: Frame): string => `<!doctype html>
<html lang="de" xmlns="http://www.w3.org/1999/xhtml" xmlns:v="urn:schemas-microsoft-com:vml" xmlns:o="urn:schemas-microsoft-com:office:office">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta http-equiv="X-UA-Compatible" content="IE=edge">
  <meta name="color-scheme" content="light only">
  <meta name="supported-color-schemes" content="light only">
  <title>${e(d.subject)}</title>
  <!--[if mso]>
  <noscript><xml><o:OfficeDocumentSettings><o:PixelsPerInch>96</o:PixelsPerInch></o:OfficeDocumentSettings></xml></noscript>
  <style>.em-serif { font-family: Georgia, serif !important; } .em-sans { font-family: Arial, sans-serif !important; }</style>
  <![endif]-->
  <!-- Webfonts from the site itself, never from a third party: no recipient IP leaves our server -->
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
  </style>
</head>
<body style="margin:0;padding:0;background-color:#efece6;">
<div style="display:none;max-height:0;overflow:hidden;mso-hide:all;font-size:1px;line-height:1px;color:#efece6;opacity:0;">${d.preview}&#8199;&#847;&#8199;&#847;&#8199;&#847;&#8199;&#847;&#8199;&#847;&#8199;&#847;</div>

<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background-color:#efece6;">
  <!-- A dark band: its ground runs from edge to edge, its content stands on the 600px column -->
  <tr><td align="center" bgcolor="#1a1d1c" style="background-color:#1a1d1c;">
    <!--[if mso]><table role="presentation" width="600" cellpadding="0" cellspacing="0" border="0"><tr><td><![endif]-->
    <table role="presentation" class="em-sheet" width="600" cellpadding="0" cellspacing="0" border="0" style="width:600px;max-width:600px;"><tr><td class="em-pad" style="padding:22px 40px 44px;">
        <table role="presentation" cellpadding="0" cellspacing="0" border="0"><tr>
          <td style="vertical-align:middle;">
            <div class="em-serif" style="font-family:'Big Shoulders Display','Arial Narrow',Arial,sans-serif;font-size:21px;font-weight:800;line-height:1.2;color:#efece6;">${BRAND}</div>
          </td>
        </tr></table>
        <!-- The opening, as on the site: label and title at poster size on the dark ground -->
        <p class="em-sans" style="margin:44px 0 12px;font-family:'Public Sans','Helvetica Neue',Helvetica,Arial,sans-serif;font-size:14px;font-weight:600;line-height:1.3;color:#e78768;">${d.label}</p>
        <h1 class="em-display em-serif" style="margin:0;font-family:'Big Shoulders Display','Arial Narrow',Arial,sans-serif;font-size:50px;font-weight:800;line-height:1.02;color:#efece6;">${d.title}</h1>
    </td></tr></table>
    <!--[if mso]></td></tr></table><![endif]-->
  </td></tr>
  <!-- A paper band: its ground runs from edge to edge, its content stands on the 600px column -->
  <tr><td align="center" bgcolor="#efece6" style="background-color:#efece6;">
    <!--[if mso]><table role="presentation" width="600" cellpadding="0" cellspacing="0" border="0"><tr><td><![endif]-->
    <table role="presentation" class="em-sheet" width="600" cellpadding="0" cellspacing="0" border="0" style="width:600px;max-width:600px;"><tr><td class="em-pad" style="padding:40px 40px 36px;">
${d.body}
    </td></tr></table>
    <!--[if mso]></td></tr></table><![endif]-->
  </td></tr>
  <!-- A dark band: its ground runs from edge to edge, its content stands on the 600px column -->
  <tr><td align="center" bgcolor="#1a1d1c" style="background-color:#1a1d1c;">
    <!--[if mso]><table role="presentation" width="600" cellpadding="0" cellspacing="0" border="0"><tr><td><![endif]-->
${d.footer}
    </td></tr></table>
    <!--[if mso]></td></tr></table><![endif]-->
  </td></tr>
</table>
</body>
</html>
`

const CONTACT = e(site.contactEmail)

/** The participant mails' foot: who we are, how to reach us, why this mail came. */
export const participantFooter = (recipientEmail: string): string =>
  `    <table role="presentation" class="em-sheet" width="600" cellpadding="0" cellspacing="0" border="0" style="width:600px;max-width:600px;"><tr><td class="em-pad" style="padding:32px 40px 34px;">
        <p class="em-serif" style="margin:0;font-family:'Big Shoulders Display','Arial Narrow',Arial,sans-serif;font-size:21px;font-weight:800;line-height:1.25;color:#efece6;">${BRAND}</p>
        <p class="em-sans" style="margin:10px 0 0;font-family:'Public Sans','Helvetica Neue',Helvetica,Arial,sans-serif;font-size:14px;line-height:1.65;color:#abaaa5;">Wir treffen uns alle zwei bis vier Wochen im Raum Straubing. Ein Abend dauert zwei bis drei Stunden. Du kannst ohne Vorerfahrung kommen und selbst entscheiden, wie viel du spendest.</p>
        <p class="em-sans" style="margin:16px 0 0;font-family:'Public Sans','Helvetica Neue',Helvetica,Arial,sans-serif;font-size:14px;font-weight:600;line-height:1.5;"><a href="https://mens-circle.de" target="_blank" style="color:#e78768;text-decoration:none;">mens-circle.de</a><span style="color:#abaaa5;">&nbsp;&nbsp;·&nbsp;&nbsp;</span><a href="mailto:${CONTACT}" target="_blank" style="color:#e78768;text-decoration:none;white-space:nowrap;">${CONTACT}</a></p>
        <p class="em-sans" style="margin:20px 0 0;padding-top:16px;border-top:1px solid #3c3e3c;font-family:'Public Sans','Helvetica Neue',Helvetica,Arial,sans-serif;font-size:12px;line-height:1.6;color:#abaaa5;">Du hast dich mit ${e(recipientEmail)} für diesen Abend angemeldet.</p>
        <p class="em-sans" style="margin:10px 0 0;font-family:'Public Sans','Helvetica Neue',Helvetica,Arial,sans-serif;font-size:12px;line-height:1.6;color:#abaaa5;"><a href="https://mens-circle.de/impressum" target="_blank" style="color:#efece6;text-decoration:underline;">Impressum</a>&nbsp;&nbsp;·&nbsp;&nbsp;<a href="https://mens-circle.de/datenschutz" target="_blank" style="color:#efece6;text-decoration:underline;">Datenschutz</a></p>`

/** The host's notes carry only where they came from. */
export const ADMIN_FOOTER = `    <table role="presentation" class="em-sheet" width="600" cellpadding="0" cellspacing="0" border="0" style="width:600px;max-width:600px;"><tr><td class="em-pad" style="padding:18px 40px 22px;">
        <p class="em-sans" style="margin:0;font-family:'Public Sans','Helvetica Neue',Helvetica,Arial,sans-serif;font-size:12px;line-height:1.6;color:#abaaa5;">Automatische Benachrichtigung von <a href="https://mens-circle.de/admin" target="_blank" style="color:#e78768;text-decoration:none;">mens-circle.de</a></p>`

/** An underlined link in the body's ink. */
export const link = (href: string, text: string, nowrap = false): string =>
  `<a href="${e(href)}" class="em-link" style="color:#1a1d1c;text-decoration:underline;text-underline-offset:3px;${nowrap ? 'white-space:nowrap;' : ''}">${text}</a>`

/** The closing words and the host's name. */
export const signOff = (words: string): string =>
  `<p class="em-sans" style="margin:32px 0 0;font-family:'Public Sans','Helvetica Neue',Helvetica,Arial,sans-serif;font-size:17px;line-height:1.5;color:#1a1d1c;">${words}</p>
<p class="em-serif" style="margin:4px 0 0;font-family:'Big Shoulders Display','Arial Narrow',Arial,sans-serif;font-size:26px;font-weight:800;line-height:1.2;color:#1a1d1c;">Markus</p>`

/** The host's address as a link, for a participant without a cancel link. */
export const contactLink = (): string => link(`mailto:${site.contactEmail}`, CONTACT, true)

export const eventUrl = (ev: EventRecord): string => `${config.APP_URL}/event/${ev.slug}`

/** The pointer to the event page under the participant mails' details. */
export const eventPageLine = (ev: EventRecord): string =>
  `<p class="em-sans" style="margin:0 0 18px;font-family:'Public Sans','Helvetica Neue',Helvetica,Arial,sans-serif;font-size:15px;line-height:1.65;color:#565755;">Adresse und Anfahrt findest du auch auf der ${link(eventUrl(ev), 'Seite des Termins')}.</p>
`

const fact = (key: string, value: string, style = ''): string =>
  value
    ? `
<tr>
  <td width="96" class="em-key em-sans" style="width:96px;padding:4px 12px 4px 0;vertical-align:top;font-family:'Public Sans','Helvetica Neue',Helvetica,Arial,sans-serif;font-size:14px;line-height:24px;color:#565755;">${key}</td>
  <td class="em-sans" style="padding:4px 0;vertical-align:top;font-family:'Public Sans','Helvetica Neue',Helvetica,Arial,sans-serif;font-size:16px;line-height:24px;color:#1a1d1c;${style}">${e(value)}</td>
</tr>
`
    : ''

/**
 * The date between two rules, with the facts a participant needs to come. The weekday
 * ("Donnerstag,") and the date ("26. November 2026") each keep to one line, so a
 * narrow mail breaks after the weekday.
 */
export const dateCard = (ev: EventRecord): string => {
  const dateLong = formatDateLong(ev.event_date)
  const [weekday, ...rest] = dateLong.split(', ')
  const day = rest.join(', ')

  return `<!-- The date: open between two rules, the facts that belong together -->
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:6px 0 30px;">
  <tr><td class="em-card" style="padding:22px 0 20px;border-top:1px solid #abaaa5;border-bottom:1px solid #abaaa5;">
    <p class="em-sans" style="margin:0 0 10px;font-family:'Public Sans','Helvetica Neue',Helvetica,Arial,sans-serif;font-size:14px;font-weight:600;line-height:1.3;color:#565755;">Dein Termin</p>
    <p class="em-date em-serif" style="margin:0;font-family:'Big Shoulders Display','Arial Narrow',Arial,sans-serif;font-size:26px;font-weight:800;line-height:1.25;color:#1a1d1c;">${day ? `<span style="white-space:nowrap;">${e(`${weekday},`)}</span> <span style="white-space:nowrap;">${e(day)}</span>` : `${e(dateLong)}`}</p>
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin-top:18px;">
      <tr><td style="padding-top:12px;border-top:1px solid #abaaa5;">
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
${[
  fact('Zeit', formatTimeRange(ev.start_time, ev.end_time)),
  fact('Ort', ev.location),
  fact('Adresse', fullAddress(ev)),
  fact('Treffpunkt', ev.location_details, 'white-space:pre-line;'),
  fact('Beitrag', ev.cost_basis),
].join('\n')}
        </table>
      </td></tr>
    </table>
  </td></tr>
</table>`
}

/** The one action of a mail: square, as everything you press on the site. */
export const button = (
  href: string,
  text: string,
  margin: string,
): string => `<table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin:${margin};">
  <tr><td bgcolor="#e2491b" style="background-color:#e2491b;">
    <a href="${e(href)}" target="_blank" class="em-sans" style="display:inline-block;padding:15px 28px;font-family:'Public Sans','Helvetica Neue',Helvetica,Arial,sans-serif;font-size:16px;font-weight:600;line-height:1.1;color:#0b0d0c;text-decoration:none;">${text}&nbsp;&nbsp;&rarr;</a>
  </td></tr>
</table>`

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

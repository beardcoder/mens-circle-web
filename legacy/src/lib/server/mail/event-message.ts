/**
 * A message the host writes to everyone on an evening's list (the back office,
 * "Nachricht an die Teilnehmer"), in the frame of the other participant mails.
 */
import { escapeHtml as e } from '../../shared/html'
import { textBlocks } from '../../shared/text'

export interface EventMessageHtmlData {
  /** The host's text, already as mail paragraphs (`messageBodyHtml`). */
  bodyHtml: string
  cancelUrl: string
  contactEmail: string
  dateLong: string
  eventTitle: string
  eventUrl: string
  firstName: string
  /** The first words, shown by mail clients beside the subject. */
  preview: string
  recipientEmail: string
  subject: string
  timeRange: string
}

const PARAGRAPH = "margin:0 0 18px;font-family:'Public Sans','Helvetica Neue',Helvetica,Arial,sans-serif;font-size:17px;line-height:1.65;color:#1a1d1c;"

/** The host's plain text as mail paragraphs and lists, escaped. */
export const messageBodyHtml = (text: string): string =>
  textBlocks(text)
    .map((block) =>
      block.list
        ? `<ul class="em-sans" style="${PARAGRAPH}padding-left:22px;">${block.lines.map((line) => `<li style="margin:0 0 6px;">${e(line)}</li>`).join('')}</ul>`
        : `<p class="em-sans" style="${PARAGRAPH}">${block.lines.map((line) => e(line)).join('<br>')}</p>`,
    )
    .join('\n')

export const eventMessageHtml = (d: EventMessageHtmlData): string => `<!doctype html>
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
<div style="display:none;max-height:0;overflow:hidden;mso-hide:all;font-size:1px;line-height:1px;color:#efece6;opacity:0;">${e(d.preview)}&#8199;&#847;&#8199;&#847;&#8199;&#847;&#8199;&#847;&#8199;&#847;&#8199;&#847;</div>

<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background-color:#efece6;">
  <!-- A dark band: its ground runs from edge to edge, its content stands on the 600px column -->
  <tr><td align="center" bgcolor="#1a1d1c" style="background-color:#1a1d1c;">
    <!--[if mso]><table role="presentation" width="600" cellpadding="0" cellspacing="0" border="0"><tr><td><![endif]-->
    <table role="presentation" class="em-sheet" width="600" cellpadding="0" cellspacing="0" border="0" style="width:600px;max-width:600px;"><tr><td class="em-pad" style="padding:22px 40px 44px;">
        <table role="presentation" cellpadding="0" cellspacing="0" border="0"><tr>
          <td style="vertical-align:middle;">
            <div class="em-serif" style="font-family:'Big Shoulders Display','Arial Narrow',Arial,sans-serif;font-size:21px;font-weight:800;line-height:1.2;color:#efece6;">Männerkreis Niederbayern</div>
          </td>
        </tr></table>
        <!-- The opening, as on the site: label and title at poster size on the dark ground -->
        <p class="em-sans" style="margin:44px 0 12px;font-family:'Public Sans','Helvetica Neue',Helvetica,Arial,sans-serif;font-size:14px;font-weight:600;line-height:1.3;color:#e78768;">Nachricht zum Termin</p>
        <h1 class="em-display em-serif" style="margin:0;font-family:'Big Shoulders Display','Arial Narrow',Arial,sans-serif;font-size:50px;font-weight:800;line-height:1.02;color:#efece6;">${e(d.subject)}</h1>
    </td></tr></table>
    <!--[if mso]></td></tr></table><![endif]-->
  </td></tr>
  <!-- A paper band: its ground runs from edge to edge, its content stands on the 600px column -->
  <tr><td align="center" bgcolor="#efece6" style="background-color:#efece6;">
    <!--[if mso]><table role="presentation" width="600" cellpadding="0" cellspacing="0" border="0"><tr><td><![endif]-->
    <table role="presentation" class="em-sheet" width="600" cellpadding="0" cellspacing="0" border="0" style="width:600px;max-width:600px;"><tr><td class="em-pad" style="padding:40px 40px 36px;">
<p class="em-sans" style="margin:0 0 18px;font-family:'Public Sans','Helvetica Neue',Helvetica,Arial,sans-serif;font-size:17px;line-height:1.65;color:#1a1d1c;">Hallo ${e(d.firstName)},</p>
${d.bodyHtml}
<p class="em-sans" style="margin:24px 0 18px;font-family:'Public Sans','Helvetica Neue',Helvetica,Arial,sans-serif;font-size:15px;line-height:1.65;color:#565755;">Es geht um <a href="${e(d.eventUrl)}" class="em-link" style="color:#1a1d1c;text-decoration:underline;text-underline-offset:3px;">${e(d.eventTitle)}</a> am ${e(d.dateLong)}${d.timeRange ? `, ${e(d.timeRange)}` : ''}.${d.cancelUrl ? ` Falls dir etwas dazwischenkommt, <a href="${e(d.cancelUrl)}" class="em-link" style="color:#1a1d1c;text-decoration:underline;text-underline-offset:3px;white-space:nowrap;">sag hier ab</a>.` : ''}</p>
<p class="em-sans" style="margin:32px 0 0;font-family:'Public Sans','Helvetica Neue',Helvetica,Arial,sans-serif;font-size:17px;line-height:1.5;color:#1a1d1c;">Viele Grüße</p>
<p class="em-serif" style="margin:4px 0 0;font-family:'Big Shoulders Display','Arial Narrow',Arial,sans-serif;font-size:26px;font-weight:800;line-height:1.2;color:#1a1d1c;">Markus</p>
    </td></tr></table>
    <!--[if mso]></td></tr></table><![endif]-->
  </td></tr>
  <!-- A dark band: its ground runs from edge to edge, its content stands on the 600px column -->
  <tr><td align="center" bgcolor="#1a1d1c" style="background-color:#1a1d1c;">
    <!--[if mso]><table role="presentation" width="600" cellpadding="0" cellspacing="0" border="0"><tr><td><![endif]-->
    <table role="presentation" class="em-sheet" width="600" cellpadding="0" cellspacing="0" border="0" style="width:600px;max-width:600px;"><tr><td class="em-pad" style="padding:32px 40px 34px;">
        <p class="em-serif" style="margin:0;font-family:'Big Shoulders Display','Arial Narrow',Arial,sans-serif;font-size:21px;font-weight:800;line-height:1.25;color:#efece6;">Männerkreis Niederbayern</p>
        <p class="em-sans" style="margin:10px 0 0;font-family:'Public Sans','Helvetica Neue',Helvetica,Arial,sans-serif;font-size:14px;line-height:1.65;color:#abaaa5;">Wir treffen uns alle zwei bis vier Wochen im Raum Straubing. Ein Abend dauert zwei bis drei Stunden. Du kannst ohne Vorerfahrung kommen und selbst entscheiden, wie viel du spendest.</p>
        <p class="em-sans" style="margin:16px 0 0;font-family:'Public Sans','Helvetica Neue',Helvetica,Arial,sans-serif;font-size:14px;font-weight:600;line-height:1.5;"><a href="https://mens-circle.de" target="_blank" style="color:#e78768;text-decoration:none;">mens-circle.de</a><span style="color:#abaaa5;">&nbsp;&nbsp;·&nbsp;&nbsp;</span><a href="mailto:${e(d.contactEmail)}" target="_blank" style="color:#e78768;text-decoration:none;white-space:nowrap;">${e(d.contactEmail)}</a></p>
        <p class="em-sans" style="margin:20px 0 0;padding-top:16px;border-top:1px solid #3c3e3c;font-family:'Public Sans','Helvetica Neue',Helvetica,Arial,sans-serif;font-size:12px;line-height:1.6;color:#abaaa5;">Du hast dich mit ${e(d.recipientEmail)} für diesen Abend angemeldet.</p>
        <p class="em-sans" style="margin:10px 0 0;font-family:'Public Sans','Helvetica Neue',Helvetica,Arial,sans-serif;font-size:12px;line-height:1.6;color:#abaaa5;"><a href="https://mens-circle.de/impressum" target="_blank" style="color:#efece6;text-decoration:underline;">Impressum</a>&nbsp;&nbsp;·&nbsp;&nbsp;<a href="https://mens-circle.de/datenschutz" target="_blank" style="color:#efece6;text-decoration:underline;">Datenschutz</a></p>
    </td></tr></table>
    <!--[if mso]></td></tr></table><![endif]-->
  </td></tr>
</table>
</body>
</html>
`

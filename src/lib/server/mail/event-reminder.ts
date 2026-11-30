/** The reminder the evening before or on the day. Generated from the former listmonk template; edit freely. */
import { escapeHtml as e } from '../../shared/html'

export interface EventReminderHtmlData {
  address: string | number
  cancelUrl: string | number
  closingWord: string | number
  contactEmail: string | number
  costBasis: string | number
  dateDay: string | number
  dateLong: string | number
  dateWeekday: string | number
  eventTitle: string | number
  eventUrl: string | number
  firstName: string | number
  location: string | number
  locationDetails: string | number
  recipientEmail: string | number
  subject: string | number
  timeRange: string | number
  whenWord: string | number
  whenWordCap: string | number
}

export const eventReminderHtml = (d: EventReminderHtmlData): string => `<!doctype html>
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
<div style="display:none;max-height:0;overflow:hidden;mso-hide:all;font-size:1px;line-height:1px;color:#efece6;opacity:0;">Kurze Erinnerung an deinen Abend im Männerkreis.&#8199;&#847;&#8199;&#847;&#8199;&#847;&#8199;&#847;&#8199;&#847;&#8199;&#847;</div>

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
        <p class="em-sans" style="margin:44px 0 12px;font-family:'Public Sans','Helvetica Neue',Helvetica,Arial,sans-serif;font-size:14px;font-weight:600;line-height:1.3;color:#e78768;">Erinnerung</p>
        <h1 class="em-display em-serif" style="margin:0;font-family:'Big Shoulders Display','Arial Narrow',Arial,sans-serif;font-size:50px;font-weight:800;line-height:1.02;color:#efece6;">${e(d.whenWordCap)} ist es so&nbsp;weit.</h1>
    </td></tr></table>
    <!--[if mso]></td></tr></table><![endif]-->
  </td></tr>
  <!-- A paper band: its ground runs from edge to edge, its content stands on the 600px column -->
  <tr><td align="center" bgcolor="#efece6" style="background-color:#efece6;">
    <!--[if mso]><table role="presentation" width="600" cellpadding="0" cellspacing="0" border="0"><tr><td><![endif]-->
    <table role="presentation" class="em-sheet" width="600" cellpadding="0" cellspacing="0" border="0" style="width:600px;max-width:600px;"><tr><td class="em-pad" style="padding:40px 40px 36px;">
<p class="em-sans" style="margin:0 0 18px;font-family:'Public Sans','Helvetica Neue',Helvetica,Arial,sans-serif;font-size:17px;line-height:1.65;color:#1a1d1c;">Hallo ${e(d.firstName)}, der <strong style="font-weight:600;color:#1a1d1c;">${e(d.eventTitle)}</strong> findet ${e(d.whenWord)} statt. Ich freue mich auf dich.</p>

<!-- The date: open between two rules, the facts that belong together -->
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:6px 0 30px;">
  <tr><td class="em-card" style="padding:22px 0 20px;border-top:1px solid #abaaa5;border-bottom:1px solid #abaaa5;">
    <p class="em-sans" style="margin:0 0 10px;font-family:'Public Sans','Helvetica Neue',Helvetica,Arial,sans-serif;font-size:14px;font-weight:600;line-height:1.3;color:#565755;">Dein Termin</p>
    <p class="em-date em-serif" style="margin:0;font-family:'Big Shoulders Display','Arial Narrow',Arial,sans-serif;font-size:26px;font-weight:800;line-height:1.25;color:#1a1d1c;">${d.dateDay ? `<span style="white-space:nowrap;">${e(d.dateWeekday)}</span> <span style="white-space:nowrap;">${e(d.dateDay)}</span>` : `${e(d.dateLong)}`}</p>
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin-top:18px;">
      <tr><td style="padding-top:12px;border-top:1px solid #abaaa5;">
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
${
  d.timeRange
    ? `
<tr>
  <td width="96" class="em-key em-sans" style="width:96px;padding:4px 12px 4px 0;vertical-align:top;font-family:'Public Sans','Helvetica Neue',Helvetica,Arial,sans-serif;font-size:14px;line-height:24px;color:#565755;">Zeit</td>
  <td class="em-sans" style="padding:4px 0;vertical-align:top;font-family:'Public Sans','Helvetica Neue',Helvetica,Arial,sans-serif;font-size:16px;line-height:24px;color:#1a1d1c;">${e(d.timeRange)}</td>
</tr>
`
    : ''
}
${
  d.location
    ? `
<tr>
  <td width="96" class="em-key em-sans" style="width:96px;padding:4px 12px 4px 0;vertical-align:top;font-family:'Public Sans','Helvetica Neue',Helvetica,Arial,sans-serif;font-size:14px;line-height:24px;color:#565755;">Ort</td>
  <td class="em-sans" style="padding:4px 0;vertical-align:top;font-family:'Public Sans','Helvetica Neue',Helvetica,Arial,sans-serif;font-size:16px;line-height:24px;color:#1a1d1c;">${e(d.location)}</td>
</tr>
`
    : ''
}
${
  d.address
    ? `
<tr>
  <td width="96" class="em-key em-sans" style="width:96px;padding:4px 12px 4px 0;vertical-align:top;font-family:'Public Sans','Helvetica Neue',Helvetica,Arial,sans-serif;font-size:14px;line-height:24px;color:#565755;">Adresse</td>
  <td class="em-sans" style="padding:4px 0;vertical-align:top;font-family:'Public Sans','Helvetica Neue',Helvetica,Arial,sans-serif;font-size:16px;line-height:24px;color:#1a1d1c;">${e(d.address)}</td>
</tr>
`
    : ''
}
${
  d.locationDetails
    ? `
<tr>
  <td width="96" class="em-key em-sans" style="width:96px;padding:4px 12px 4px 0;vertical-align:top;font-family:'Public Sans','Helvetica Neue',Helvetica,Arial,sans-serif;font-size:14px;line-height:24px;color:#565755;">Treffpunkt</td>
  <td class="em-sans" style="padding:4px 0;vertical-align:top;font-family:'Public Sans','Helvetica Neue',Helvetica,Arial,sans-serif;font-size:16px;line-height:24px;color:#1a1d1c;white-space:pre-line;">${e(d.locationDetails)}</td>
</tr>
`
    : ''
}
${
  d.costBasis
    ? `
<tr>
  <td width="96" class="em-key em-sans" style="width:96px;padding:4px 12px 4px 0;vertical-align:top;font-family:'Public Sans','Helvetica Neue',Helvetica,Arial,sans-serif;font-size:14px;line-height:24px;color:#565755;">Beitrag</td>
  <td class="em-sans" style="padding:4px 0;vertical-align:top;font-family:'Public Sans','Helvetica Neue',Helvetica,Arial,sans-serif;font-size:16px;line-height:24px;color:#1a1d1c;">${e(d.costBasis)}</td>
</tr>
`
    : ''
}
        </table>
      </td></tr>
    </table>
  </td></tr>
</table>
<p class="em-sans" style="margin:0 0 18px;font-family:'Public Sans','Helvetica Neue',Helvetica,Arial,sans-serif;font-size:17px;line-height:1.65;color:#1a1d1c;">Komm einfach so, wie du gerade bist. Falls du kurzfristig verhindert bist, ${d.cancelUrl ? `<a href="${e(d.cancelUrl)}" class="em-link" style="color:#1a1d1c;text-decoration:underline;text-underline-offset:3px;white-space:nowrap;">sag bitte hier ab</a>, dann wird dein Platz wieder frei.` : `gib mir bitte kurz Bescheid an <a href="mailto:${e(d.contactEmail)}" class="em-link" style="color:#1a1d1c;text-decoration:underline;text-underline-offset:3px;white-space:nowrap;">${e(d.contactEmail)}</a>.`}</p>
${
  d.eventUrl
    ? `<p class="em-sans" style="margin:0 0 18px;font-family:'Public Sans','Helvetica Neue',Helvetica,Arial,sans-serif;font-size:15px;line-height:1.65;color:#565755;">Alle Infos zum Abend findest du jederzeit auf der <a href="${e(d.eventUrl)}" class="em-link" style="color:#1a1d1c;text-decoration:underline;text-underline-offset:3px;">Seite des Termins</a>.</p>
`
    : ''
}
<p class="em-sans" style="margin:32px 0 0;font-family:'Public Sans','Helvetica Neue',Helvetica,Arial,sans-serif;font-size:17px;line-height:1.5;color:#1a1d1c;">Bis ${e(d.closingWord)}</p>
<p class="em-serif" style="margin:4px 0 0;font-family:'Big Shoulders Display','Arial Narrow',Arial,sans-serif;font-size:26px;font-weight:800;line-height:1.2;color:#1a1d1c;">Markus</p>
    </td></tr></table>
    <!--[if mso]></td></tr></table><![endif]-->
  </td></tr>
  <!-- A dark band: its ground runs from edge to edge, its content stands on the 600px column -->
  <tr><td align="center" bgcolor="#1a1d1c" style="background-color:#1a1d1c;">
    <!--[if mso]><table role="presentation" width="600" cellpadding="0" cellspacing="0" border="0"><tr><td><![endif]-->
    <table role="presentation" class="em-sheet" width="600" cellpadding="0" cellspacing="0" border="0" style="width:600px;max-width:600px;"><tr><td class="em-pad" style="padding:32px 40px 34px;">
        <p class="em-serif" style="margin:0;font-family:'Big Shoulders Display','Arial Narrow',Arial,sans-serif;font-size:21px;font-weight:800;line-height:1.25;color:#efece6;">Männerkreis Niederbayern</p>
        <p class="em-sans" style="margin:10px 0 0;font-family:'Public Sans','Helvetica Neue',Helvetica,Arial,sans-serif;font-size:14px;line-height:1.65;color:#abaaa5;">Ein Männerkreis in Niederbayern, im Raum Straubing. Wir treffen uns alle zwei bis vier Wochen für zwei bis drei Stunden, auf Spendenbasis und ohne Vorerfahrung.</p>
        <p class="em-sans" style="margin:16px 0 0;font-family:'Public Sans','Helvetica Neue',Helvetica,Arial,sans-serif;font-size:14px;font-weight:600;line-height:1.5;"><a href="https://mens-circle.de" target="_blank" style="color:#e78768;text-decoration:none;">mens-circle.de</a><span style="color:#abaaa5;">&nbsp;&nbsp;·&nbsp;&nbsp;</span><a href="mailto:${e(d.contactEmail)}" target="_blank" style="color:#e78768;text-decoration:none;white-space:nowrap;">${e(d.contactEmail)}</a></p>
        <p class="em-sans" style="margin:20px 0 0;padding-top:16px;border-top:1px solid #3c3e3c;font-family:'Public Sans','Helvetica Neue',Helvetica,Arial,sans-serif;font-size:12px;line-height:1.6;color:#abaaa5;">Diese E-Mail ging an ${e(d.recipientEmail)}, weil du dich für einen Abend des Männerkreises angemeldet hast.</p>
        <p class="em-sans" style="margin:10px 0 0;font-family:'Public Sans','Helvetica Neue',Helvetica,Arial,sans-serif;font-size:12px;line-height:1.6;color:#abaaa5;"><a href="https://mens-circle.de/impressum" target="_blank" style="color:#efece6;text-decoration:underline;">Impressum</a>&nbsp;&nbsp;·&nbsp;&nbsp;<a href="https://mens-circle.de/datenschutz" target="_blank" style="color:#efece6;text-decoration:underline;">Datenschutz</a></p>
    </td></tr></table>
    <!--[if mso]></td></tr></table><![endif]-->
  </td></tr>
</table>
</body>
</html>
`

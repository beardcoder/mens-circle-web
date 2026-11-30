/** The admin's note of a new registration. Generated from the former listmonk template; edit freely. */
import { escapeHtml as e } from '../../shared/html'

export interface AdminNotificationHtmlData {
  activeCount: string | number
  adminUrl: string | number
  dateShort: string | number
  eventTitle: string | number
  location: string | number
  maxParticipants: string | number
  participantEmail: string | number
  participantName: string | number
  participantPhone: string | number
  statusLabel: string | number
  subject: string | number
  timeRange: string | number
}

export const adminNotificationHtml = (d: AdminNotificationHtmlData): string => `<!doctype html>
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
<div style="display:none;max-height:0;overflow:hidden;mso-hide:all;font-size:1px;line-height:1px;color:#efece6;opacity:0;">Neue Anmeldung: ${e(d.participantName)}&#8199;&#847;&#8199;&#847;&#8199;&#847;&#8199;&#847;&#8199;&#847;&#8199;&#847;</div>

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
        <p class="em-sans" style="margin:44px 0 12px;font-family:'Public Sans','Helvetica Neue',Helvetica,Arial,sans-serif;font-size:14px;font-weight:600;line-height:1.3;color:#e78768;">Benachrichtigung</p>
        <h1 class="em-display em-serif" style="margin:0;font-family:'Big Shoulders Display','Arial Narrow',Arial,sans-serif;font-size:50px;font-weight:800;line-height:1.02;color:#efece6;">Neue Anmeldung.</h1>
    </td></tr></table>
    <!--[if mso]></td></tr></table><![endif]-->
  </td></tr>
  <!-- A paper band: its ground runs from edge to edge, its content stands on the 600px column -->
  <tr><td align="center" bgcolor="#efece6" style="background-color:#efece6;">
    <!--[if mso]><table role="presentation" width="600" cellpadding="0" cellspacing="0" border="0"><tr><td><![endif]-->
    <table role="presentation" class="em-sheet" width="600" cellpadding="0" cellspacing="0" border="0" style="width:600px;max-width:600px;"><tr><td class="em-pad" style="padding:40px 40px 36px;">
<p class="em-sans" style="margin:0 0 24px;font-family:'Public Sans','Helvetica Neue',Helvetica,Arial,sans-serif;font-size:17px;line-height:1.65;color:#1a1d1c;"><strong style="font-weight:600;color:#1a1d1c;">${e(d.eventTitle)}</strong></p>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:0 0 28px;border-bottom:1px solid #c9c7c2;">
      <tr>
        <td width="110" class="em-key em-sans" style="width:110px;padding:11px 12px 11px 0;border-top:1px solid #c9c7c2;vertical-align:top;font-family:'Public Sans','Helvetica Neue',Helvetica,Arial,sans-serif;font-size:14px;line-height:24px;color:#565755;">Name</td>
        <td class="em-sans" style="padding:11px 0;border-top:1px solid #c9c7c2;vertical-align:top;font-family:'Public Sans','Helvetica Neue',Helvetica,Arial,sans-serif;font-size:16px;line-height:24px;color:#1a1d1c;">${e(d.participantName)}</td>
      </tr>
      <tr>
        <td width="110" class="em-key em-sans" style="width:110px;padding:11px 12px 11px 0;border-top:1px solid #c9c7c2;vertical-align:top;font-family:'Public Sans','Helvetica Neue',Helvetica,Arial,sans-serif;font-size:14px;line-height:24px;color:#565755;">E-Mail</td>
        <td class="em-sans" style="padding:11px 0;border-top:1px solid #c9c7c2;vertical-align:top;font-family:'Public Sans','Helvetica Neue',Helvetica,Arial,sans-serif;font-size:16px;line-height:24px;color:#1a1d1c;"><a href="mailto:${e(d.participantEmail)}" class="em-link" style="color:#1a1d1c;text-decoration:underline;text-underline-offset:3px;white-space:nowrap;">${e(d.participantEmail)}</a></td>
      </tr>
${
  d.participantPhone
    ? `
      <tr>
        <td width="110" class="em-key em-sans" style="width:110px;padding:11px 12px 11px 0;border-top:1px solid #c9c7c2;vertical-align:top;font-family:'Public Sans','Helvetica Neue',Helvetica,Arial,sans-serif;font-size:14px;line-height:24px;color:#565755;">Telefon</td>
        <td class="em-sans" style="padding:11px 0;border-top:1px solid #c9c7c2;vertical-align:top;font-family:'Public Sans','Helvetica Neue',Helvetica,Arial,sans-serif;font-size:16px;line-height:24px;color:#1a1d1c;">${e(d.participantPhone)}</td>
      </tr>
`
    : ''
}
      <tr>
        <td width="110" class="em-key em-sans" style="width:110px;padding:11px 12px 11px 0;border-top:1px solid #c9c7c2;vertical-align:top;font-family:'Public Sans','Helvetica Neue',Helvetica,Arial,sans-serif;font-size:14px;line-height:24px;color:#565755;">Status</td>
        <td class="em-sans" style="padding:11px 0;border-top:1px solid #c9c7c2;vertical-align:top;font-family:'Public Sans','Helvetica Neue',Helvetica,Arial,sans-serif;font-size:16px;line-height:24px;color:#1a1d1c;">${e(d.statusLabel)}</td>
      </tr>
</table>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:0 0 28px;border-bottom:1px solid #c9c7c2;">
      <tr>
        <td width="110" class="em-key em-sans" style="width:110px;padding:11px 12px 11px 0;border-top:1px solid #c9c7c2;vertical-align:top;font-family:'Public Sans','Helvetica Neue',Helvetica,Arial,sans-serif;font-size:14px;line-height:24px;color:#565755;">Datum</td>
        <td class="em-sans" style="padding:11px 0;border-top:1px solid #c9c7c2;vertical-align:top;font-family:'Public Sans','Helvetica Neue',Helvetica,Arial,sans-serif;font-size:16px;line-height:24px;color:#1a1d1c;">${e(d.dateShort)}</td>
      </tr>
${
  d.timeRange
    ? `
      <tr>
        <td width="110" class="em-key em-sans" style="width:110px;padding:11px 12px 11px 0;border-top:1px solid #c9c7c2;vertical-align:top;font-family:'Public Sans','Helvetica Neue',Helvetica,Arial,sans-serif;font-size:14px;line-height:24px;color:#565755;">Uhrzeit</td>
        <td class="em-sans" style="padding:11px 0;border-top:1px solid #c9c7c2;vertical-align:top;font-family:'Public Sans','Helvetica Neue',Helvetica,Arial,sans-serif;font-size:16px;line-height:24px;color:#1a1d1c;">${e(d.timeRange)}</td>
      </tr>
`
    : ''
}
${
  d.location
    ? `
      <tr>
        <td width="110" class="em-key em-sans" style="width:110px;padding:11px 12px 11px 0;border-top:1px solid #c9c7c2;vertical-align:top;font-family:'Public Sans','Helvetica Neue',Helvetica,Arial,sans-serif;font-size:14px;line-height:24px;color:#565755;">Ort</td>
        <td class="em-sans" style="padding:11px 0;border-top:1px solid #c9c7c2;vertical-align:top;font-family:'Public Sans','Helvetica Neue',Helvetica,Arial,sans-serif;font-size:16px;line-height:24px;color:#1a1d1c;">${e(d.location)}</td>
      </tr>
`
    : ''
}
</table>
<!-- The count: open between two rules -->
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:2px 0 0;">
  <tr><td style="padding:22px 0;border-top:1px solid #abaaa5;border-bottom:1px solid #abaaa5;">
    <p class="em-serif" style="margin:0;font-family:'Big Shoulders Display','Arial Narrow',Arial,sans-serif;font-size:44px;font-weight:800;line-height:1;color:#1a1d1c;">${e(d.activeCount)}<span style="color:#565755;font-size:24px;">&nbsp;von&nbsp;${e(d.maxParticipants)}</span></p>
    <p class="em-sans" style="margin:10px 0 0;font-family:'Public Sans','Helvetica Neue',Helvetica,Arial,sans-serif;font-size:14px;font-weight:600;line-height:1.3;color:#565755;">Plätzen belegt</p>
  </td></tr>
</table>
${
  d.adminUrl
    ? `
<!-- The one action: to the evening's registrations -->
<table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin:28px 0 0;">
  <tr><td bgcolor="#e2491b" style="background-color:#e2491b;">
    <a href="${e(d.adminUrl)}" target="_blank" class="em-sans" style="display:inline-block;padding:15px 28px;font-family:'Public Sans','Helvetica Neue',Helvetica,Arial,sans-serif;font-size:16px;font-weight:600;line-height:1.1;color:#0b0d0c;text-decoration:none;">Anmeldungen ansehen&nbsp;&nbsp;&rarr;</a>
  </td></tr>
</table>
`
    : ''
}
    </td></tr></table>
    <!--[if mso]></td></tr></table><![endif]-->
  </td></tr>
  <!-- A dark band: its ground runs from edge to edge, its content stands on the 600px column -->
  <tr><td align="center" bgcolor="#1a1d1c" style="background-color:#1a1d1c;">
    <!--[if mso]><table role="presentation" width="600" cellpadding="0" cellspacing="0" border="0"><tr><td><![endif]-->
    <table role="presentation" class="em-sheet" width="600" cellpadding="0" cellspacing="0" border="0" style="width:600px;max-width:600px;"><tr><td class="em-pad" style="padding:18px 40px 22px;">
        <p class="em-sans" style="margin:0;font-family:'Public Sans','Helvetica Neue',Helvetica,Arial,sans-serif;font-size:12px;line-height:1.6;color:#abaaa5;">Automatische Benachrichtigung von <a href="https://mens-circle.de/admin" target="_blank" style="color:#e78768;text-decoration:none;">mens-circle.de</a></p>
    </td></tr></table>
    <!--[if mso]></td></tr></table><![endif]-->
  </td></tr>
</table>
</body>
</html>
`

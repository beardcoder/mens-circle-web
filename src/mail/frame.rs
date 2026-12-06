//! The frame every mail shares, as the templates were generated from the former
//! listmonk template: the head with the site's own webfonts, the hidden preview,
//! the dark masthead with label and title, the paper band for the content and the
//! dark foot. The pieces join to the same bytes the TypeScript templates wrote.
use crate::shared::brand::{BRAND, MAIL, MailColours};
use crate::shared::html::escape_html as e;
use crate::shared::site::site;

/// Body text on paper; also the style of the host's own paragraphs (event_message.rs).
pub(super) fn paragraph_style() -> String {
    let ink = BRAND.ink;

    format!(
        "margin:0 0 18px;font-family:'Public Sans','Helvetica Neue',Helvetica,Arial,sans-serif;font-size:17px;line-height:1.65;color:{ink};"
    )
}

/// A text link on paper.
pub(super) fn link_style(nowrap: bool) -> String {
    let ink = BRAND.ink;
    let nowrap = if nowrap { "white-space:nowrap;" } else { "" };

    format!("color:{ink};text-decoration:underline;text-underline-offset:3px;{nowrap}")
}

/// The whole document. `preview_html` is already escaped; `title_html` too.
pub(super) fn document(subject: &str, preview_html: &str, label: &str, title_html: &str, body: &str, foot: &str) -> String {
    let (paper, ink) = (BRAND.paper, BRAND.ink);
    let link_on_ink = MAIL.link_on_ink;
    let subject = e(subject);
    let brand = e(&site().site_name);
    let open = dark_band_open("22px 40px 44px");
    let paper_open = band_open("A paper band", paper, "40px 40px 36px");
    let close = band_close();

    format!(
        r#"<!doctype html>
<html lang="de" xmlns="http://www.w3.org/1999/xhtml" xmlns:v="urn:schemas-microsoft-com:vml" xmlns:o="urn:schemas-microsoft-com:office:office">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta http-equiv="X-UA-Compatible" content="IE=edge">
  <meta name="color-scheme" content="light only">
  <meta name="supported-color-schemes" content="light only">
  <title>{subject}</title>
  <!--[if mso]>
  <noscript><xml><o:OfficeDocumentSettings><o:PixelsPerInch>96</o:PixelsPerInch></o:OfficeDocumentSettings></xml></noscript>
  <style>.em-serif {{ font-family: Georgia, serif !important; }} .em-sans {{ font-family: Arial, sans-serif !important; }}</style>
  <![endif]-->
  <!-- Webfonts from the site itself, never from a third party: no recipient IP leaves our server -->
  <!--[if !mso]><!-->
  <style>
    @font-face {{ font-family:'Big Shoulders Display'; font-style:normal; font-weight:100 900; font-display:swap; src:url(https://mens-circle.de/fonts/mail/big-shoulders-display.woff2) format('woff2'); }}
    /* Dates and counts stand on the line */
    .em-serif, .em-event__date {{ font-feature-settings:'lnum'; font-variant-numeric:lining-nums; }}
    @font-face {{ font-family:'Public Sans'; font-style:normal; font-weight:100 900; font-display:swap; src:url(https://mens-circle.de/fonts/mail/public-sans.woff2) format('woff2'); }}
  </style>
  <!--<![endif]-->
  <style>
    body {{ margin:0 !important; padding:0 !important; width:100% !important; -webkit-text-size-adjust:100%; }}
    table {{ border-collapse:collapse !important; }}
    img {{ border:0; line-height:100%; outline:none; text-decoration:none; -ms-interpolation-mode:bicubic; }}
    a {{ color:{ink}; }}
    a[x-apple-data-detectors] {{ color:inherit !important; text-decoration:none !important; font-size:inherit !important; font-family:inherit !important; font-weight:inherit !important; line-height:inherit !important; }}
    .em-link {{ color:{ink} !important; text-decoration:underline; text-underline-offset:3px; }}
    @media only screen and (max-width:620px) {{
      .em-sheet {{ width:100% !important; }}
      .em-pad {{ padding-left:24px !important; padding-right:24px !important; }}
      .em-display {{ font-size:36px !important; }}
      .em-date {{ font-size:23px !important; }}
      .em-key {{ width:84px !important; }}
    }}
  </style>
</head>
<body style="margin:0;padding:0;background-color:{paper};">
<div style="display:none;max-height:0;overflow:hidden;mso-hide:all;font-size:1px;line-height:1px;color:{paper};opacity:0;">{preview_html}&#8199;&#847;&#8199;&#847;&#8199;&#847;&#8199;&#847;&#8199;&#847;&#8199;&#847;</div>

<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background-color:{paper};">
{open}
        <table role="presentation" cellpadding="0" cellspacing="0" border="0"><tr>
          <td style="vertical-align:middle;">
            <div class="em-serif" style="font-family:'Big Shoulders Display','Arial Narrow',Arial,sans-serif;font-size:21px;font-weight:800;line-height:1.2;color:{paper};">{brand}</div>
          </td>
        </tr></table>
        <!-- The opening, as on the site: label and title at poster size on the dark ground -->
        <p class="em-sans" style="margin:44px 0 12px;font-family:'Public Sans','Helvetica Neue',Helvetica,Arial,sans-serif;font-size:14px;font-weight:600;line-height:1.3;color:{link_on_ink};">{label}</p>
        <h1 class="em-display em-serif" style="margin:0;font-family:'Big Shoulders Display','Arial Narrow',Arial,sans-serif;font-size:50px;font-weight:800;line-height:1.02;color:{paper};">{title_html}</h1>
{close}
{paper_open}
{body}{close}
{foot}
</table>
</body>
</html>
"#
    )
}

/// Opens a band whose ground runs from edge to edge while its content stands on the 600px column.
fn band_open(name: &str, ground: &str, padding: &str) -> String {
    format!(
        r#"  <!-- {name}: its ground runs from edge to edge, its content stands on the 600px column -->
  <tr><td align="center" bgcolor="{ground}" style="background-color:{ground};">
    <!--[if mso]><table role="presentation" width="600" cellpadding="0" cellspacing="0" border="0"><tr><td><![endif]-->
    <table role="presentation" class="em-sheet" width="600" cellpadding="0" cellspacing="0" border="0" style="width:600px;max-width:600px;"><tr><td class="em-pad" style="padding:{padding};">"#
    )
}

fn dark_band_open(padding: &str) -> String {
    band_open("A dark band", BRAND.ink, padding)
}

fn band_close() -> String {
    r#"    </td></tr></table>
    <!--[if mso]></td></tr></table><![endif]-->
  </td></tr>"#
        .to_string()
}

/// The dark foot of the participant mails: the brand, what an evening is, the
/// contact, why this address got the mail, the legal links.
pub(super) fn participant_foot(contact_email: &str, recipient_email: &str) -> String {
    let paper = BRAND.paper;
    let MailColours { muted_on_ink, link_on_ink, line_on_ink, .. } = MAIL;
    let brand = e(&site().site_name);
    let contact = e(contact_email);
    let recipient = e(recipient_email);
    let open = dark_band_open("32px 40px 34px");
    let close = band_close();

    format!(
        r#"{open}
        <p class="em-serif" style="margin:0;font-family:'Big Shoulders Display','Arial Narrow',Arial,sans-serif;font-size:21px;font-weight:800;line-height:1.25;color:{paper};">{brand}</p>
        <p class="em-sans" style="margin:10px 0 0;font-family:'Public Sans','Helvetica Neue',Helvetica,Arial,sans-serif;font-size:14px;line-height:1.65;color:{muted_on_ink};">Wir treffen uns alle zwei bis vier Wochen im Raum Straubing. Ein Abend dauert zwei bis drei Stunden. Du kannst ohne Vorerfahrung kommen und selbst entscheiden, wie viel du spendest.</p>
        <p class="em-sans" style="margin:16px 0 0;font-family:'Public Sans','Helvetica Neue',Helvetica,Arial,sans-serif;font-size:14px;font-weight:600;line-height:1.5;"><a href="https://mens-circle.de" target="_blank" style="color:{link_on_ink};text-decoration:none;">mens-circle.de</a><span style="color:{muted_on_ink};">&nbsp;&nbsp;·&nbsp;&nbsp;</span><a href="mailto:{contact}" target="_blank" style="color:{link_on_ink};text-decoration:none;white-space:nowrap;">{contact}</a></p>
        <p class="em-sans" style="margin:20px 0 0;padding-top:16px;border-top:1px solid {line_on_ink};font-family:'Public Sans','Helvetica Neue',Helvetica,Arial,sans-serif;font-size:12px;line-height:1.6;color:{muted_on_ink};">Du hast dich mit {recipient} für diesen Abend angemeldet.</p>
        <p class="em-sans" style="margin:10px 0 0;font-family:'Public Sans','Helvetica Neue',Helvetica,Arial,sans-serif;font-size:12px;line-height:1.6;color:{muted_on_ink};"><a href="https://mens-circle.de/impressum" target="_blank" style="color:{paper};text-decoration:underline;">Impressum</a>&nbsp;&nbsp;·&nbsp;&nbsp;<a href="https://mens-circle.de/datenschutz" target="_blank" style="color:{paper};text-decoration:underline;">Datenschutz</a></p>
{close}"#
    )
}

/// The admin's foot: one line, where the note came from.
pub(super) fn admin_foot() -> String {
    let MailColours { muted_on_ink, link_on_ink, .. } = MAIL;
    let open = dark_band_open("18px 40px 22px");
    let close = band_close();

    format!(
        r#"{open}
        <p class="em-sans" style="margin:0;font-family:'Public Sans','Helvetica Neue',Helvetica,Arial,sans-serif;font-size:12px;line-height:1.6;color:{muted_on_ink};">Automatische Benachrichtigung von <a href="https://mens-circle.de/admin" target="_blank" style="color:{link_on_ink};text-decoration:none;">mens-circle.de</a></p>
{close}"#
    )
}

/// The facts of a participant's evening, as the confirmation and the reminder show
/// them: the date between two rules, then time, place, address, meeting point, fee.
pub(super) struct DateCard<'a> {
    pub date_weekday: &'a str,
    pub date_day: &'a str,
    pub date_long: &'a str,
    pub time_range: &'a str,
    pub location: &'a str,
    pub address: &'a str,
    pub location_details: &'a str,
    pub cost_basis: &'a str,
}

fn fact_row(key: &str, value: &str, pre_line: bool) -> String {
    if value.is_empty() {
        return String::new();
    }

    let (ink, muted) = (BRAND.ink, MAIL.muted);
    let value = e(value);
    let pre_line = if pre_line { "white-space:pre-line;" } else { "" };

    format!(
        r#"
<tr>
  <td width="96" class="em-key em-sans" style="width:96px;padding:4px 12px 4px 0;vertical-align:top;font-family:'Public Sans','Helvetica Neue',Helvetica,Arial,sans-serif;font-size:14px;line-height:24px;color:{muted};">{key}</td>
  <td class="em-sans" style="padding:4px 0;vertical-align:top;font-family:'Public Sans','Helvetica Neue',Helvetica,Arial,sans-serif;font-size:16px;line-height:24px;color:{ink};{pre_line}">{value}</td>
</tr>
"#
    )
}

pub(super) fn date_card(d: &DateCard) -> String {
    let ink = BRAND.ink;
    let MailColours { muted, line_strong, .. } = MAIL;
    let date = if d.date_day.is_empty() {
        e(d.date_long)
    } else {
        format!(
            r#"<span style="white-space:nowrap;">{}</span> <span style="white-space:nowrap;">{}</span>"#,
            e(d.date_weekday),
            e(d.date_day)
        )
    };
    let time = fact_row("Zeit", d.time_range, false);
    let location = fact_row("Ort", d.location, false);
    let address = fact_row("Adresse", d.address, false);
    let details = fact_row("Treffpunkt", d.location_details, true);
    let cost = fact_row("Beitrag", d.cost_basis, false);

    format!(
        r#"<!-- The date: open between two rules, the facts that belong together -->
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:6px 0 30px;">
  <tr><td class="em-card" style="padding:22px 0 20px;border-top:1px solid {line_strong};border-bottom:1px solid {line_strong};">
    <p class="em-sans" style="margin:0 0 10px;font-family:'Public Sans','Helvetica Neue',Helvetica,Arial,sans-serif;font-size:14px;font-weight:600;line-height:1.3;color:{muted};">Dein Termin</p>
    <p class="em-date em-serif" style="margin:0;font-family:'Big Shoulders Display','Arial Narrow',Arial,sans-serif;font-size:26px;font-weight:800;line-height:1.25;color:{ink};">{date}</p>
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin-top:18px;">
      <tr><td style="padding-top:12px;border-top:1px solid {line_strong};">
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
{time}
{location}
{address}
{details}
{cost}
        </table>
      </td></tr>
    </table>
  </td></tr>
</table>
"#
    )
}

/// "Adresse und Anfahrt findest du auch auf der Seite des Termins."
pub(super) fn event_page_line(event_url: &str) -> String {
    if event_url.is_empty() {
        return String::new();
    }

    let muted = MAIL.muted;
    let link = link_style(false);

    format!(
        r#"<p class="em-sans" style="margin:0 0 18px;font-family:'Public Sans','Helvetica Neue',Helvetica,Arial,sans-serif;font-size:15px;line-height:1.65;color:{muted};">Adresse und Anfahrt findest du auch auf der <a href="{}" class="em-link" style="{link}">Seite des Termins</a>.</p>
"#,
        e(event_url)
    )
}

/// The greeting at the end: a short line, then the host's name large.
pub(super) fn signature(closing: &str) -> String {
    let ink = BRAND.ink;

    format!(
        r#"<p class="em-sans" style="margin:32px 0 0;font-family:'Public Sans','Helvetica Neue',Helvetica,Arial,sans-serif;font-size:17px;line-height:1.5;color:{ink};">{closing}</p>
<p class="em-serif" style="margin:4px 0 0;font-family:'Big Shoulders Display','Arial Narrow',Arial,sans-serif;font-size:26px;font-weight:800;line-height:1.2;color:{ink};">Markus</p>
"#
    )
}

/// The one action: square, as everything you press on the site.
pub(super) fn action_button(comment: &str, margin: &str, href: &str, label: &str) -> String {
    let (accent, on_accent) = (BRAND.accent, BRAND.char);

    format!(
        r#"
<!-- {comment} -->
<table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin:{margin};">
  <tr><td bgcolor="{accent}" style="background-color:{accent};">
    <a href="{}" target="_blank" class="em-sans" style="display:inline-block;padding:15px 28px;font-family:'Public Sans','Helvetica Neue',Helvetica,Arial,sans-serif;font-size:16px;font-weight:600;line-height:1.1;color:{on_accent};text-decoration:none;">{label}&nbsp;&nbsp;&rarr;</a>
  </td></tr>
</table>
"#,
        e(href)
    )
}

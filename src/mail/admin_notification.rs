//! The admin's note of a new registration. Generated from the former listmonk template; edit freely.
use super::frame;
use crate::shared::brand::{BRAND, MAIL, MailColours};
use crate::shared::html::escape_html as e;

pub struct AdminNotificationHtml<'a> {
    pub active_count: i64,
    pub admin_url: &'a str,
    pub date_short: &'a str,
    pub event_title: &'a str,
    pub location: &'a str,
    pub max_participants: i64,
    pub participant_email: &'a str,
    pub participant_name: &'a str,
    pub participant_phone: &'a str,
    pub status_label: &'a str,
    pub subject: &'a str,
    pub time_range: &'a str,
}

/// One row of the two lists, between thin rules; `value_html` is already escaped.
fn row(key: &str, value_html: &str) -> String {
    let ink = BRAND.ink;
    let MailColours { muted, line, .. } = MAIL;

    format!(
        r#"      <tr>
        <td width="110" class="em-key em-sans" style="width:110px;padding:11px 12px 11px 0;border-top:1px solid {line};vertical-align:top;font-family:'Public Sans','Helvetica Neue',Helvetica,Arial,sans-serif;font-size:14px;line-height:24px;color:{muted};">{key}</td>
        <td class="em-sans" style="padding:11px 0;border-top:1px solid {line};vertical-align:top;font-family:'Public Sans','Helvetica Neue',Helvetica,Arial,sans-serif;font-size:16px;line-height:24px;color:{ink};">{value_html}</td>
      </tr>
"#
    )
}

/// A row that only stands when it has a value, set apart by blank lines as the template did.
fn optional_row(key: &str, value: &str) -> String {
    if value.is_empty() { String::new() } else { format!("\n{}", row(key, &e(value))) }
}

pub fn admin_notification_html(d: &AdminNotificationHtml) -> String {
    let ink = BRAND.ink;
    let MailColours { muted, line, line_strong, .. } = MAIL;
    let paragraph = frame::paragraph_style().replacen("margin:0 0 18px;", "margin:0 0 24px;", 1);
    let list_open = format!(
        r#"<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:0 0 28px;border-bottom:1px solid {line};">"#
    );
    let email = format!(r#"<a href="mailto:{0}" class="em-link" style="{1}">{0}</a>"#, e(d.participant_email), frame::link_style(true));
    let mut body = format!(
        r#"<p class="em-sans" style="{paragraph}"><strong style="font-weight:600;color:{ink};">{}</strong></p>
{list_open}
{}{}{}
{}</table>
{list_open}
{}{}
{}
</table>
"#,
        e(d.event_title),
        row("Name", &e(d.participant_name)),
        row("E-Mail", &email),
        optional_row("Telefon", d.participant_phone),
        row("Status", &e(d.status_label)),
        row("Datum", &e(d.date_short)),
        optional_row("Uhrzeit", d.time_range),
        optional_row("Ort", d.location),
    );

    body += &format!(
        r#"<!-- The count: open between two rules -->
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:2px 0 0;">
  <tr><td style="padding:22px 0;border-top:1px solid {line_strong};border-bottom:1px solid {line_strong};">
    <p class="em-serif" style="margin:0;font-family:'Big Shoulders Display','Arial Narrow',Arial,sans-serif;font-size:44px;font-weight:800;line-height:1;color:{ink};">{}<span style="color:{muted};font-size:24px;">&nbsp;von&nbsp;{}</span></p>
    <p class="em-sans" style="margin:10px 0 0;font-family:'Public Sans','Helvetica Neue',Helvetica,Arial,sans-serif;font-size:14px;font-weight:600;line-height:1.3;color:{muted};">Plätzen belegt</p>
  </td></tr>
</table>
"#,
        d.active_count, d.max_participants
    );

    if !d.admin_url.is_empty() {
        body += &frame::action_button("The one action: to the evening's registrations", "28px 0 0", d.admin_url, "Anmeldungen ansehen");
    }

    body += "\n";

    frame::document(
        d.subject,
        &format!("Neue Anmeldung: {}", e(d.participant_name)),
        "Benachrichtigung",
        "Neue Anmeldung.",
        &body,
        &frame::admin_foot(),
    )
}

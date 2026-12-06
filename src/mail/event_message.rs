//! A message the host writes to everyone on an evening's list (the back office,
//! "Nachricht an die Teilnehmer"), in the frame of the other participant mails.
use super::frame;
use crate::shared::brand::MAIL;
use crate::shared::html::escape_html as e;
use crate::shared::text::text_blocks;

pub struct EventMessageHtml<'a> {
    /// The host's text, already as mail paragraphs (`message_body_html`).
    pub body_html: &'a str,
    pub cancel_url: &'a str,
    pub contact_email: &'a str,
    pub date_long: &'a str,
    pub event_title: &'a str,
    pub event_url: &'a str,
    pub first_name: &'a str,
    /// The first words, shown by mail clients beside the subject.
    pub preview: &'a str,
    pub recipient_email: &'a str,
    pub subject: &'a str,
    pub time_range: &'a str,
}

/// The host's plain text as mail paragraphs and lists, escaped.
pub fn message_body_html(text: &str) -> String {
    let paragraph = frame::paragraph_style();

    text_blocks(text)
        .iter()
        .map(|block| {
            if block.list {
                let items: String = block.lines.iter().map(|line| format!(r#"<li style="margin:0 0 6px;">{}</li>"#, e(line))).collect();

                format!(r#"<ul class="em-sans" style="{paragraph}padding-left:22px;">{items}</ul>"#)
            } else {
                format!(
                    r#"<p class="em-sans" style="{paragraph}">{}</p>"#,
                    block.lines.iter().map(|line| e(line)).collect::<Vec<_>>().join("<br>")
                )
            }
        })
        .collect::<Vec<_>>()
        .join("\n")
}

pub fn event_message_html(d: &EventMessageHtml) -> String {
    let muted = MAIL.muted;
    let paragraph = frame::paragraph_style();
    let time = if d.time_range.is_empty() { String::new() } else { format!(", {}", e(d.time_range)) };
    let cancel = if d.cancel_url.is_empty() {
        String::new()
    } else {
        format!(
            r#" Falls dir etwas dazwischenkommt, <a href="{}" class="em-link" style="{}">sag hier ab</a>."#,
            e(d.cancel_url),
            frame::link_style(true)
        )
    };
    let mut body = format!(
        r#"<p class="em-sans" style="{paragraph}">Hallo {},</p>
{}
<p class="em-sans" style="margin:24px 0 18px;font-family:'Public Sans','Helvetica Neue',Helvetica,Arial,sans-serif;font-size:15px;line-height:1.65;color:{muted};">Es geht um <a href="{}" class="em-link" style="{}">{}</a> am {}{time}.{cancel}</p>
"#,
        e(d.first_name),
        d.body_html,
        e(d.event_url),
        frame::link_style(false),
        e(d.event_title),
        e(d.date_long),
    );

    body += &frame::signature("Viele Grüße");

    frame::document(
        d.subject,
        &e(d.preview),
        "Nachricht zum Termin",
        &e(d.subject),
        &body,
        &frame::participant_foot(d.contact_email, d.recipient_email),
    )
}

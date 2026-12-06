//! The reminder the evening before or on the day. Generated from the former listmonk template; edit freely.
use super::frame::{self, DateCard};
use crate::shared::brand::BRAND;
use crate::shared::html::escape_html as e;

pub struct EventReminderHtml<'a> {
    pub address: &'a str,
    pub cancel_url: &'a str,
    pub closing_word: &'a str,
    pub contact_email: &'a str,
    pub cost_basis: &'a str,
    pub date_day: &'a str,
    pub date_long: &'a str,
    pub date_weekday: &'a str,
    pub event_title: &'a str,
    pub event_url: &'a str,
    pub first_name: &'a str,
    pub location: &'a str,
    pub location_details: &'a str,
    pub recipient_email: &'a str,
    pub subject: &'a str,
    pub time_range: &'a str,
    pub when_word: &'a str,
    pub when_word_cap: &'a str,
}

pub fn event_reminder_html(d: &EventReminderHtml) -> String {
    let ink = BRAND.ink;
    let paragraph = frame::paragraph_style();
    let mut body = format!(
        r#"<p class="em-sans" style="{paragraph}">Hallo {}, wir treffen uns {} zu <strong style="font-weight:600;color:{ink};">„{}“</strong>.</p>

"#,
        e(d.first_name),
        e(d.when_word),
        e(d.event_title)
    );

    body += &frame::date_card(&DateCard {
        date_weekday: d.date_weekday,
        date_day: d.date_day,
        date_long: d.date_long,
        time_range: d.time_range,
        location: d.location,
        address: d.address,
        location_details: d.location_details,
        cost_basis: d.cost_basis,
    });

    let cancel = if d.cancel_url.is_empty() {
        format!(r#"schreib mir an <a href="mailto:{0}" class="em-link" style="{1}">{0}</a>."#, e(d.contact_email), frame::link_style(true))
    } else {
        format!(
            r#"<a href="{}" class="em-link" style="{}">sag hier ab</a>. Dann wird dein Platz wieder frei."#,
            e(d.cancel_url),
            frame::link_style(true)
        )
    };

    body += &format!(
        r#"<p class="em-sans" style="{paragraph}">Falls dir etwas dazwischenkommt, {cancel}</p>
"#
    );
    body += &frame::event_page_line(d.event_url);
    body += "\n";
    body += &frame::signature(&format!("Bis {}", e(d.closing_word)));

    frame::document(
        d.subject,
        "Dein Termin im Männerkreis rückt näher. Hier stehen Uhrzeit und Treffpunkt.",
        "Erinnerung",
        &format!("{} ist Männerkreis", e(d.when_word_cap)),
        &body,
        &frame::participant_foot(d.contact_email, d.recipient_email),
    )
}

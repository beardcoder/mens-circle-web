//! The participant's confirmation. Generated from the former listmonk template; edit freely.
use super::frame::{self, DateCard};
use crate::shared::brand::BRAND;
use crate::shared::html::escape_html as e;

pub struct RegistrationConfirmationHtml<'a> {
    pub address: &'a str,
    pub cancel_url: &'a str,
    pub contact_email: &'a str,
    pub cost_basis: &'a str,
    pub date_day: &'a str,
    pub date_long: &'a str,
    pub date_weekday: &'a str,
    pub description: &'a str,
    pub event_title: &'a str,
    pub event_url: &'a str,
    pub first_name: &'a str,
    pub ics_url: &'a str,
    pub location: &'a str,
    pub location_details: &'a str,
    pub recipient_email: &'a str,
    pub subject: &'a str,
    pub time_range: &'a str,
}

pub fn registration_confirmation_html(d: &RegistrationConfirmationHtml) -> String {
    let ink = BRAND.ink;
    let paragraph = frame::paragraph_style();
    let mut body = format!(
        r#"<p class="em-sans" style="{paragraph}">Hallo {}, du bist für <strong style="font-weight:600;color:{ink};">„{}“</strong> angemeldet.</p>

"#,
        e(d.first_name),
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

    if !d.ics_url.is_empty() {
        body += &frame::action_button(
            "The one action: square, as everything you press on the site",
            "0 0 30px",
            d.ics_url,
            "In den Kalender eintragen",
        );
    }

    if !d.description.is_empty() {
        body += &format!(
            r#"{}
<p class="em-sans" style="{paragraph}white-space:pre-line;">{}</p>
"#,
            subheading("Was dich erwartet"),
            e(d.description)
        );
    }

    let cancel = if d.cancel_url.is_empty() {
        format!(
            r#"schreib mir kurz an <a href="mailto:{0}" class="em-link" style="{1}">{0}</a>"#,
            e(d.contact_email),
            frame::link_style(true)
        )
    } else {
        format!(r#"<a href="{}" class="em-link" style="{}">sag hier ab</a>"#, e(d.cancel_url), frame::link_style(true))
    };

    body += &format!(
        r#"{}
<p class="em-sans" style="{paragraph}">Komm gern ein paar Minuten früher, damit wir gemeinsam anfangen können. Du brauchst nichts vorzubereiten. Falls dir etwas dazwischenkommt, {cancel}. Dann wird dein Platz wieder frei.</p>
"#,
        subheading("Vor dem Treffen")
    );
    body += &frame::event_page_line(d.event_url);
    body += "\n";
    body += &frame::signature("Bis zum Treffen");

    frame::document(
        d.subject,
        "Dein Platz ist reserviert. Treffpunkt und Uhrzeit stehen in dieser Mail.",
        "Anmeldung bestätigt",
        "Dein Platz ist reserviert",
        &body,
        &frame::participant_foot(d.contact_email, d.recipient_email),
    )
}

fn subheading(text: &str) -> String {
    let ink = BRAND.ink;

    format!(
        r#"<h2 class="em-serif" style="margin:36px 0 12px;font-family:'Big Shoulders Display','Arial Narrow',Arial,sans-serif;font-size:26px;font-weight:800;line-height:1.25;color:{ink};">{text}</h2>"#
    )
}

//! The participant and admin mails as finished messages for `Mailer::deliver`.
//! The HTML comes from the designed templates beside this file; the text part says
//! the same in a few lines.
mod frame;

pub mod admin_notification;
pub mod event_message;
pub mod event_reminder;
pub mod registration_confirmation;

use admin_notification::{AdminNotificationHtml, admin_notification_html};
use event_message::{EventMessageHtml, event_message_html, message_body_html};
use event_reminder::{EventReminderHtml, event_reminder_html};
use registration_confirmation::{RegistrationConfirmationHtml, registration_confirmation_html};

use crate::config::Config;
use crate::services::mailer::Message;
use crate::shared::format::full_address;
use crate::shared::records::{Event, Person};
use crate::shared::site::site;
use crate::shared::time::{format_date_long, format_date_short, format_time_range};

fn event_url(config: &Config, ev: &Event) -> String {
    format!("{}/event/{}", config.app_url, ev.slug)
}

/// Everything a participant needs to come.
struct EventDetail {
    event_title: String,
    event_url: String,
    date_long: String,
    /// "Donnerstag," and "26. November 2026": the templates keep each on one line, so a
    /// narrow mail breaks after the weekday.
    date_weekday: String,
    date_day: String,
    time_range: String,
    location: String,
    address: String,
    location_details: String,
    cost_basis: String,
}

fn event_detail(config: &Config, ev: &Event) -> EventDetail {
    let date_long = format_date_long(&ev.event_date);
    let (date_weekday, date_day) = match date_long.split_once(", ") {
        Some((weekday, rest)) => (format!("{weekday},"), rest.to_string()),
        None => (String::new(), String::new()),
    };

    EventDetail {
        event_title: ev.title.clone(),
        event_url: event_url(config, ev),
        date_long,
        date_weekday,
        date_day,
        time_range: format_time_range(&ev.start_time, &ev.end_time),
        location: ev.location.clone(),
        address: full_address(&ev.street, &ev.postal_code, &ev.city),
        location_details: ev.location_details.clone(),
        cost_basis: ev.cost_basis.clone(),
    }
}

/// The lines that are there, one per line.
fn lines(parts: &[Option<String>]) -> String {
    parts.iter().flatten().cloned().collect::<Vec<_>>().join("\n")
}

fn line(s: impl Into<String>) -> Option<String> {
    Some(s.into())
}

fn line_if(condition: bool, s: impl Into<String>) -> Option<String> {
    condition.then(|| s.into())
}

fn text_detail(config: &Config, ev: &Event) -> String {
    let d = event_detail(config, ev);
    let time = if d.time_range.is_empty() { String::new() } else { format!(", {}", d.time_range) };

    lines(&[
        line(format!("{}: {}{time}", d.event_title, d.date_long)),
        line_if(!d.location.is_empty(), format!("Ort: {}", d.location)),
        line_if(!d.address.is_empty(), format!("Adresse: {}", d.address)),
        line_if(!d.location_details.is_empty(), format!("Treffpunkt: {}", d.location_details)),
        line_if(!d.cost_basis.is_empty(), format!("Beitrag: {}", d.cost_basis)),
        line(format!("Terminseite: {}", d.event_url)),
    ])
}

fn cancel_line(config: &Config, cancel_url: &str) -> String {
    if cancel_url.is_empty() {
        format!("Falls dir etwas dazwischenkommt, schreib mir an {}.", config.contact_email)
    } else {
        format!("Falls dir etwas dazwischenkommt, sag hier ab: {cancel_url}")
    }
}

/// The participant's confirmation, with the calendar link and their cancel link.
pub fn registration_confirmation(config: &Config, ev: &Event, p: &Person, cancel_url: &str) -> Message {
    let subject = format!("Anmeldebestätigung: {}", ev.title);
    let d = event_detail(config, ev);
    let ics_url = format!("{}/api/public/events/{}/ics", config.app_url, ev.slug);
    let html = registration_confirmation_html(&RegistrationConfirmationHtml {
        subject: &subject,
        first_name: &p.first_name,
        recipient_email: &p.email,
        contact_email: &config.contact_email,
        cancel_url,
        ics_url: &ics_url,
        description: &ev.description,
        event_title: &d.event_title,
        event_url: &d.event_url,
        date_long: &d.date_long,
        date_weekday: &d.date_weekday,
        date_day: &d.date_day,
        time_range: &d.time_range,
        location: &d.location,
        address: &d.address,
        location_details: &d.location_details,
        cost_basis: &d.cost_basis,
    });
    let text = lines(&[
        line(format!("Hallo {}, dein Platz ist reserviert.", p.first_name)),
        line(""),
        line(text_detail(config, ev)),
        line(""),
        line(cancel_line(config, cancel_url)),
        line(""),
        line("Bis zum Treffen"),
        line("Markus"),
        line(site().site_name.as_str()),
    ]);

    Message { to: p.email.clone(), subject, text, html }
}

/// The reminder the evening before ("morgen") or on the day ("heute").
pub fn event_reminder(config: &Config, ev: &Event, p: &Person, is_today: bool, cancel_url: &str) -> Message {
    let when_word = if is_today { "heute" } else { "morgen" };
    let closing_word = if is_today { "gleich" } else { "morgen" };
    let subject = format!("Erinnerung für {when_word}: {}", ev.title);
    let d = event_detail(config, ev);
    let html = event_reminder_html(&EventReminderHtml {
        subject: &subject,
        first_name: &p.first_name,
        recipient_email: &p.email,
        contact_email: &config.contact_email,
        cancel_url,
        when_word,
        when_word_cap: if is_today { "Heute" } else { "Morgen" },
        closing_word,
        event_title: &d.event_title,
        event_url: &d.event_url,
        date_long: &d.date_long,
        date_weekday: &d.date_weekday,
        date_day: &d.date_day,
        time_range: &d.time_range,
        location: &d.location,
        address: &d.address,
        location_details: &d.location_details,
        cost_basis: &d.cost_basis,
    });
    let text = lines(&[
        line(format!("Hallo {}, wir treffen uns {when_word} zu „{}“.", p.first_name, ev.title)),
        line(""),
        line(text_detail(config, ev)),
        line(""),
        line(cancel_line(config, cancel_url)),
        line(""),
        line(format!("Bis {closing_word}")),
        line("Markus"),
    ]);

    Message { to: p.email.clone(), subject, text, html }
}

/// The admin's note of a new registration.
pub fn admin_notification(config: &Config, ev: &Event, p: &Person, taken: i64) -> Message {
    let subject = format!("Neue Anmeldung: {}", ev.title);
    let participant_name = js_trim(&format!("{} {}", p.first_name, p.last_name)).to_string();
    let admin_url = format!("{}/admin/termine/{}", config.app_url, ev.id);
    let date_short = format_date_short(&ev.event_date);
    let html = admin_notification_html(&AdminNotificationHtml {
        subject: &subject,
        event_title: &ev.title,
        participant_name: &participant_name,
        participant_email: &p.email,
        participant_phone: &p.phone,
        date_short: &date_short,
        time_range: &format_time_range(&ev.start_time, &ev.end_time),
        location: &ev.location,
        active_count: taken,
        max_participants: ev.max_participants,
        status_label: "Angemeldet",
        admin_url: &admin_url,
    });
    let phone = if p.phone.is_empty() { String::new() } else { format!(", {}", p.phone) };
    let text = lines(&[
        line(format!("{participant_name} <{}>{phone}", p.email)),
        line(format!("hat sich angemeldet für {} am {date_short}.", ev.title)),
        line(format!("Belegt: {taken} von {}", ev.max_participants)),
        line(admin_url.as_str()),
    ]);

    Message { to: config.mail_admin_address.clone(), subject, text, html }
}

/// What the host writes to everyone on an evening's list.
pub fn event_message(config: &Config, ev: &Event, p: &Person, subject: &str, body: &str, cancel_url: &str) -> Message {
    let d = event_detail(config, ev);
    let html = event_message_html(&EventMessageHtml {
        subject,
        preview: &preview(body),
        first_name: &p.first_name,
        recipient_email: &p.email,
        contact_email: &config.contact_email,
        cancel_url,
        body_html: &message_body_html(body),
        event_title: &d.event_title,
        event_url: &d.event_url,
        date_long: &d.date_long,
        time_range: &d.time_range,
    });
    let text = lines(&[
        line(format!("Hallo {},", p.first_name)),
        line(""),
        line(js_trim(body)),
        line(""),
        line("Viele Grüße"),
        line("Markus"),
        line(""),
        line(text_detail(config, ev)),
        line(""),
        line(cancel_line(config, cancel_url)),
    ]);

    Message { to: p.email.clone(), subject: subject.into(), text, html }
}

/// JavaScript's `\s` and `trim()`: Unicode white space without U+0085, plus U+FEFF.
fn js_space(c: char) -> bool {
    (c.is_whitespace() && c != '\u{85}') || c == '\u{feff}'
}

fn js_trim(s: &str) -> &str {
    s.trim_matches(js_space)
}

/// The first 110 UTF-16 units of the message on one line, as
/// `body.replace(/\s+/g, ' ').trim().slice(0, 110)` gave them. A character cut in
/// half by the limit becomes U+FFFD, as the lone surrogate did once encoded.
fn preview(body: &str) -> String {
    let mut collapsed = String::with_capacity(body.len());
    let mut in_space = false;

    for c in body.chars() {
        if js_space(c) {
            if !in_space {
                collapsed.push(' ');
            }

            in_space = true;
        } else {
            collapsed.push(c);
            in_space = false;
        }
    }

    let mut out = String::new();
    let mut units = 0;

    for c in js_trim(&collapsed).chars() {
        let size = c.len_utf16();

        if units + size > 110 {
            if units < 110 {
                out.push('\u{fffd}');
            }

            break;
        }

        out.push(c);
        units += size;
    }

    out
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn preview_is_one_line_of_110_units() {
        assert_eq!(preview("  Hallo\n\n  zusammen\t!  "), "Hallo zusammen !");
        assert_eq!(preview(&"a".repeat(200)).len(), 110);
        assert_eq!(preview(&format!("{}😀", "a".repeat(109))), format!("{}\u{fffd}", "a".repeat(109)));
    }
}

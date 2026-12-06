//! The participant and admin mails as finished messages for `Mailer::deliver`.
//! PLACEHOLDER: the designed HTML templates are ported in this module.
use crate::config::Config;
use crate::services::mailer::Message;
use crate::shared::records::{Event, Person};

pub fn registration_confirmation(config: &Config, ev: &Event, p: &Person, cancel_url: &str) -> Message {
    let _ = (config, cancel_url);
    Message { to: p.email.clone(), subject: format!("Anmeldebestätigung: {}", ev.title), text: String::new(), html: String::new() }
}

pub fn event_reminder(config: &Config, ev: &Event, p: &Person, is_today: bool, cancel_url: &str) -> Message {
    let _ = (config, cancel_url);
    let when = if is_today { "heute" } else { "morgen" };
    Message { to: p.email.clone(), subject: format!("Erinnerung für {when}: {}", ev.title), text: String::new(), html: String::new() }
}

pub fn admin_notification(config: &Config, ev: &Event, p: &Person, taken: i64) -> Message {
    let _ = (p, taken);
    Message {
        to: config.mail_admin_address.clone(),
        subject: format!("Neue Anmeldung: {}", ev.title),
        text: String::new(),
        html: String::new(),
    }
}

pub fn event_message(config: &Config, ev: &Event, p: &Person, subject: &str, body: &str, cancel_url: &str) -> Message {
    let _ = (config, ev, cancel_url);
    Message { to: p.email.clone(), subject: subject.into(), text: body.into(), html: String::new() }
}

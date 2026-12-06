//! What happens to a registration: the public sign-up and the cancel link, and what
//! the host does in the back office (seat someone by hand, send the confirmation
//! again, write to everyone on the list). The database work is in store.rs; here it
//! meets the mails. A mail that fails is logged and never undoes what caused it.
use chrono::Utc;

use super::cancel_token::{cancel_url_for, read_cancel_token};
use crate::app::App;
use crate::mail;
use crate::shared::records::{Event, Person, Registration, holds_a_seat};
use crate::shared::time::iso;
use crate::store::{NewMessage, SeatRefusal, StampColumn};

/// A refusal worded for whoever asked, with its HTTP status.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct Refusal {
    pub message: String,
    pub status: u16,
}

#[derive(Debug)]
pub enum RegisterError {
    Refused(Refusal),
    Internal(String),
}

impl From<rusqlite::Error> for RegisterError {
    fn from(e: rusqlite::Error) -> Self {
        RegisterError::Internal(e.to_string())
    }
}

fn refuse(message: &str, status: u16) -> RegisterError {
    RegisterError::Refused(Refusal { message: message.into(), status })
}

pub struct RegistrationInput {
    pub event_id: String,
    pub first_name: String,
    pub last_name: String,
    pub email: String,
    pub phone: String,
}

pub fn confirmation_message(first_name: &str) -> String {
    format!("Dein Platz ist reserviert, {first_name}. Die Bestätigung kommt per E-Mail.")
}

/// Sends the confirmation with the calendar and cancel links; stamps the registration when it left.
pub async fn send_confirmation(app: &App, event: &Event, registration: &Registration) -> bool {
    let cancel_url = cancel_url_for(&app.config, &registration.id, &event.event_date);
    let sent = app.mailer.deliver(mail::registration_confirmation(&app.config, event, &registration.person(), &cancel_url)).await;

    if sent {
        let _ = app.store.stamp_registration(&registration.id, StampColumn::ConfirmationSentAt, &iso(Utc::now()));
    }

    sent
}

/// A public sign-up: a published, upcoming event with a free seat, one seat per address.
pub async fn register(app: &App, input: RegistrationInput) -> Result<String, RegisterError> {
    let event = app.store.event_by_id(&input.event_id)?.filter(|e| e.is_published);
    let Some(event) = event else {
        return Err(refuse("Diesen Termin konnte ich nicht finden.", 404));
    };

    if event.is_past {
        return Err(refuse("Dieser Termin ist vorbei. Schau bei den kommenden Treffen nach einem freien Platz.", 410));
    }

    let person = Person {
        first_name: input.first_name.trim().into(),
        last_name: input.last_name.trim().into(),
        email: input.email.trim().to_lowercase(),
        phone: input.phone.trim().into(),
    };
    let seat = match app.store.take_seat(&event.id, &person, false)? {
        Ok(seat) => seat,
        Err(SeatRefusal::Duplicate) => return Err(refuse("Du bist für diesen Termin bereits angemeldet.", 409)),
        Err(SeatRefusal::Full) => return Err(refuse("Für diesen Termin sind alle Plätze vergeben.", 409)),
    };

    send_confirmation(app, &event, &seat.registration).await;
    app.mailer.deliver(mail::admin_notification(&app.config, &event, &person, seat.seats_taken)).await;

    Ok(confirmation_message(&person.first_name))
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum CancelOutcome {
    Cancelled,
    Already,
    Invalid,
}

/// The signed link from a participant mail: frees the seat once.
pub fn cancel_by_token(app: &App, token: &str) -> crate::store::Result<CancelOutcome> {
    let Some(id) = read_cancel_token(&app.config, token) else {
        return Ok(CancelOutcome::Invalid);
    };
    let Some(registration) = app.store.registration_by_id(&id)? else {
        return Ok(CancelOutcome::Invalid);
    };

    if !holds_a_seat(&registration.status) {
        return Ok(CancelOutcome::Already);
    }

    app.store.set_registration_status(&registration.id, true)?;

    Ok(CancelOutcome::Cancelled)
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum SeatOutcome {
    Seated,
    Duplicate,
    Missing,
}

/// The host seats someone by hand, also on a full evening. `notify` sends the
/// confirmation as for a public sign-up.
pub async fn seat_by_hand(app: &App, event_id: &str, person: Person, notify: bool) -> crate::store::Result<SeatOutcome> {
    let Some(event) = app.store.event_by_id(event_id)? else {
        return Ok(SeatOutcome::Missing);
    };
    let person = Person { email: person.email.trim().to_lowercase(), ..person };

    match app.store.take_seat(event_id, &person, true)? {
        Err(_) => Ok(SeatOutcome::Duplicate),
        Ok(seat) => {
            if notify {
                send_confirmation(app, &event, &seat.registration).await;
            }

            Ok(SeatOutcome::Seated)
        }
    }
}

/// The host's message to everyone who holds a seat; each mail carries the recipient's own cancel link.
pub async fn send_event_message(app: &App, event_id: &str, subject: &str, body: &str) -> crate::store::Result<(i64, i64)> {
    let Some(event) = app.store.event_by_id(event_id)? else {
        return Ok((0, 0));
    };
    let (mut sent, mut failed) = (0, 0);

    for registration in app.store.registrations_of(event_id)?.into_iter().filter(|r| holds_a_seat(&r.status)) {
        let cancel_url = if event.is_past { String::new() } else { cancel_url_for(&app.config, &registration.id, &event.event_date) };

        if app.mailer.deliver(mail::event_message(&app.config, &event, &registration.person(), subject, body, &cancel_url)).await {
            sent += 1;
        } else {
            failed += 1;
        }
    }

    app.store.log_event_message(event_id, &NewMessage { subject, body, recipients: sent, failed })?;

    Ok((sent, failed))
}

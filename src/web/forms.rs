//! The public forms: the registration, the newsletter and a voice. Each is a plain
//! form; with JavaScript, `assets/scripts/form.js` posts it to `/_actions/<name>` as
//! `application/x-www-form-urlencoded` and gets JSON back: `{ "message" }` on
//! success, `{ "message", "fields": { name: message } }` otherwise. Without
//! JavaScript the event page posts the registration to itself and renders the
//! answer (`register_form`). Every form is rate-limited per IP, answered in the
//! visitor's language, and never shows an internal error. A filled honeypot
//! (`website`) gets a fake success.
use std::collections::{BTreeMap, HashMap};
use std::sync::LazyLock;
use std::time::Duration;

use axum::Router;
use axum::extract::{Form, State};
use axum::http::{HeaderMap, StatusCode};
use axum::response::{IntoResponse, Response};
use axum::routing::post;
use regex::Regex;
use serde_json::json;

use super::Peer;
use crate::app::{App, AppState};
use crate::services::listmonk::{SubscribeStatus, subscribe_to_newsletter};
use crate::services::ratelimit::client_ip;
use crate::services::registration::{RegisterError, RegistrationInput, confirmation_message, register};

pub type Fields = HashMap<String, String>;

/// What a form submission comes to.
#[derive(Debug, Clone, PartialEq, Eq)]
pub enum Outcome {
    Accepted(String),
    Refused { status: StatusCode, message: String, fields: BTreeMap<String, String> },
}

impl Outcome {
    fn refused(status: StatusCode, message: &str) -> Self {
        Outcome::Refused { status, message: message.into(), fields: BTreeMap::new() }
    }

    pub fn into_json(self) -> Response {
        match self {
            Outcome::Accepted(message) => axum::Json(json!({ "message": message })).into_response(),
            Outcome::Refused { status, message, fields } => {
                (status, axum::Json(json!({ "message": message, "fields": fields }))).into_response()
            }
        }
    }
}

const TOO_MANY: &str = "Zu viele Anfragen. Versuch es in einer Stunde noch einmal.";
const FAILED: &str = "Das Formular konnte nicht verarbeitet werden. Versuch es später noch einmal.";
const INVALID: &str = "Bitte prüfe die markierten Angaben.";
pub const NEWSLETTER_SUCCESS: &str =
    "Schau in dein Postfach und klicke auf den Bestätigungslink. Dann bekommst du die neuen Termine per E-Mail.";
pub const TESTIMONIAL_SUCCESS: &str = "Danke, dein Text ist angekommen. Ich lese ihn, bevor er auf der Website erscheint.";

/// The address rule of the forms (Zod's): no leading or double dot, a dotted domain.
static EMAIL: LazyLock<Regex> =
    LazyLock::new(|| Regex::new(r"^[A-Za-z0-9_'+\-.]*[A-Za-z0-9_+-]@([A-Za-z0-9][A-Za-z0-9\-]*\.)+[A-Za-z]{2,}$").unwrap());

fn valid_email(value: &str) -> bool {
    !value.starts_with('.') && !value.contains("..") && EMAIL.is_match(value)
}

/// Collects field messages, the first per field.
#[derive(Default)]
struct Check {
    fields: BTreeMap<String, String>,
}

impl Check {
    fn fail(&mut self, field: &str, message: &str) {
        self.fields.entry(field.into()).or_insert_with(|| message.into());
    }

    fn required(&mut self, form: &Fields, field: &str, message: &str) -> String {
        let value = form.get(field).map(|v| v.trim().to_string()).unwrap_or_default();

        if value.is_empty() {
            self.fail(field, message);
        }

        value
    }

    fn email(&mut self, form: &Fields) -> String {
        let Some(raw) = form.get("email") else {
            self.fail("email", "Bitte gib deine E-Mail-Adresse an.");
            return String::new();
        };
        let value = raw.trim().to_lowercase();

        if !valid_email(&value) {
            self.fail("email", "Bitte prüfe, ob deine E-Mail-Adresse richtig geschrieben ist.");
        }

        value
    }

    /// A checkbox: present (any value but "false") means ticked.
    fn privacy(&mut self, form: &Fields) {
        if !form.get("privacy").is_some_and(|v| !v.is_empty() && v != "false") {
            self.fail("privacy", "Bitte setze das Häkchen bei der Datenschutzerklärung.");
        }
    }

    fn done(self) -> Result<(), Outcome> {
        if self.fields.is_empty() {
            Ok(())
        } else {
            Err(Outcome::Refused { status: StatusCode::BAD_REQUEST, message: INVALID.into(), fields: self.fields })
        }
    }
}

fn optional(form: &Fields, field: &str) -> String {
    form.get(field).map(|v| v.trim().to_string()).unwrap_or_default()
}

fn honeypot(form: &Fields) -> bool {
    form.get("website").is_some_and(|v| !v.trim().is_empty())
}

/// The rate limit of one form, keyed by the visitor's address.
fn allowed(app: &App, key: &str, max_per_hour: u32, headers: &HeaderMap, peer: &Peer) -> bool {
    let ip = client_ip(headers.get("cf-connecting-ip").and_then(|v| v.to_str().ok()), peer.0, app.config.trusted_proxy);

    app.limiter.allow(key, &ip, max_per_hour, Duration::from_secs(3600))
}

/// The registration, for the JSON action and the event page posted without JavaScript.
/// A refusal (full, twice, past) reaches the visitor in its own words.
pub async fn register_form(app: &App, headers: &HeaderMap, peer: &Peer, form: &Fields) -> Outcome {
    let mut check = Check::default();
    let event_id = check.required(form, "event_id", "Bitte wähle einen Termin aus.");
    let first_name = check.required(form, "first_name", "Bitte gib deinen Vornamen an.");
    let last_name = check.required(form, "last_name", "Bitte gib deinen Nachnamen an.");
    let email = check.email(form);

    check.privacy(form);

    if let Err(refusal) = check.done() {
        return refusal;
    }

    if honeypot(form) {
        return Outcome::Accepted(confirmation_message(&first_name));
    }

    if !allowed(app, "event-register", 5, headers, peer) {
        return Outcome::refused(StatusCode::TOO_MANY_REQUESTS, TOO_MANY);
    }

    let input = RegistrationInput { event_id, first_name, last_name, email, phone: optional(form, "phone_number") };

    match register(app, input).await {
        Ok(message) => {
            // The seat counts changed.
            app.cache.purge();
            Outcome::Accepted(message)
        }
        Err(RegisterError::Refused(r)) => Outcome::refused(StatusCode::from_u16(r.status).unwrap_or(StatusCode::CONFLICT), &r.message),
        Err(RegisterError::Internal(err)) => {
            tracing::error!("[actions] event-register failed {err}");
            Outcome::refused(StatusCode::INTERNAL_SERVER_ERROR, FAILED)
        }
    }
}

/// A voice, stored unpublished: it appears once the host publishes it in the back office.
pub async fn testimonial_form(app: &App, headers: &HeaderMap, peer: &Peer, form: &Fields) -> Outcome {
    let mut check = Check::default();
    let quote = check.required(form, "quote", "Bitte schreib ein paar Sätze über deinen Abend.");
    let length = quote.encode_utf16().count();

    if !quote.is_empty() && length < 10 {
        check.fail("quote", "Dein Text braucht mindestens 10 Zeichen.");
    }

    if length > 1000 {
        check.fail("quote", "Bitte kürze deinen Text auf maximal 1000 Zeichen.");
    }

    check.privacy(form);

    if let Err(refusal) = check.done() {
        return refusal;
    }

    if honeypot(form) {
        return Outcome::Accepted(TESTIMONIAL_SUCCESS.into());
    }

    if !allowed(app, "testimonial", 3, headers, peer) {
        return Outcome::refused(StatusCode::TOO_MANY_REQUESTS, TOO_MANY);
    }

    match app.store.create_testimonial(&quote, &optional(form, "author_name"), &optional(form, "role"), false) {
        Ok(_) => Outcome::Accepted(TESTIMONIAL_SUCCESS.into()),
        Err(err) => {
            tracing::error!("[actions] testimonial failed {err}");
            Outcome::refused(StatusCode::INTERNAL_SERVER_ERROR, FAILED)
        }
    }
}

/// The newsletter: listmonk keeps the list and sends its own confirmation (double opt-in).
pub async fn newsletter_form(app: &App, headers: &HeaderMap, peer: &Peer, form: &Fields) -> Outcome {
    let mut check = Check::default();
    let email = check.email(form);

    if let Err(refusal) = check.done() {
        return refusal;
    }

    if honeypot(form) {
        return Outcome::Accepted(NEWSLETTER_SUCCESS.into());
    }

    if !allowed(app, "newsletter", 5, headers, peer) {
        return Outcome::refused(StatusCode::TOO_MANY_REQUESTS, TOO_MANY);
    }

    let result = subscribe_to_newsletter(app, &email, "").await;

    match result.status {
        SubscribeStatus::Exists => Outcome::refused(StatusCode::CONFLICT, "Diese Adresse steht schon im Verteiler."),
        _ if !result.ok => Outcome::refused(
            StatusCode::BAD_GATEWAY,
            "Ich konnte deine Adresse gerade nicht in den Verteiler aufnehmen. Versuch es später noch einmal.",
        ),
        _ => Outcome::Accepted(NEWSLETTER_SUCCESS.into()),
    }
}

async fn newsletter_action(State(app): State<AppState>, headers: HeaderMap, peer: Peer, Form(form): Form<Fields>) -> Response {
    newsletter_form(&app, &headers, &peer, &form).await.into_json()
}

async fn register_action(State(app): State<AppState>, headers: HeaderMap, peer: Peer, Form(form): Form<Fields>) -> Response {
    register_form(&app, &headers, &peer, &form).await.into_json()
}

async fn testimonial_action(State(app): State<AppState>, headers: HeaderMap, peer: Peer, Form(form): Form<Fields>) -> Response {
    testimonial_form(&app, &headers, &peer, &form).await.into_json()
}

pub fn routes() -> Router<AppState> {
    Router::new()
        .route("/_actions/register", post(register_action))
        .route("/_actions/submitTestimonial", post(testimonial_action))
        .route("/_actions/subscribeNewsletter", post(newsletter_action))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn addresses() {
        for ok in ["max@example.com", "max.muster+kreis@sub.example.de", "o'neil@example.org"] {
            assert!(valid_email(ok), "{ok}");
        }

        for bad in ["", "max", "max@example", ".max@example.com", "max..m@example.com", "max@example.c", "max@-x.de"] {
            assert!(!valid_email(bad), "{bad}");
        }
    }
}

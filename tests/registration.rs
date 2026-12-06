//! The whole registration logic against an in-memory database and a mail transport
//! that only collects (registration.test.ts). The back office's form handling
//! (`handleEventPost`, `readEventForm`, `suggestEvent`) belongs to the web layer; its
//! intents are exercised here through the services they call.
use std::sync::{Arc, Mutex};

use chrono::{DateTime, Utc};
use mens_circle::app::{App, AppState};
use mens_circle::config::Config;
use mens_circle::services::cancel_token::cancel_url_for;
use mens_circle::services::mailer::{Mailer, Message, SendFuture};
use mens_circle::services::registration::{
    CancelOutcome, RegisterError, RegistrationInput, SeatOutcome, cancel_by_token, register, seat_by_hand, send_event_message,
};
use mens_circle::services::tasks::{run_reminders, run_retention};
use mens_circle::shared::format::phone_links;
use mens_circle::shared::records::{Person, Registration};
use mens_circle::shared::text::text_to_html;
use mens_circle::store::{EventInput, Store};

type Inbox = Arc<Mutex<Vec<Message>>>;

fn config() -> Config {
    let mut config = Config::for_tests();

    config.cancel_link_secret = "registration-test-secret-of-32-characters".into();
    config.mail_admin_address = "admin@example.invalid".into();
    config
}

fn evening(day: &str) -> EventInput {
    EventInput {
        title: "Männerkreis".into(),
        event_date: day.into(),
        start_time: "19:00".into(),
        end_time: "21:30".into(),
        location: "Gemeindehaus".into(),
        city: "Straubing".into(),
        max_participants: 2,
        is_published: true,
        ..Default::default()
    }
}

/// A fresh app with one evening far in the future (two seats).
fn setup() -> (AppState, Inbox, String) {
    let (app, inbox) = App::for_tests(config());
    let ev = app.store.create_event(&evening("2099-01-01")).unwrap().id;

    (app, inbox, ev)
}

async fn sign_up(app: &App, first: &str, event_id: &str) -> Result<String, RegisterError> {
    register(
        app,
        RegistrationInput {
            event_id: event_id.into(),
            first_name: first.into(),
            last_name: "Test".into(),
            email: format!("{first}@Example.invalid"),
            phone: String::new(),
        },
    )
    .await
}

fn refusal(result: Result<String, RegisterError>) -> String {
    match result {
        Err(RegisterError::Refused(r)) => r.message,
        other => panic!("expected a refusal, got {other:?}"),
    }
}

fn first_names(app: &App) -> Vec<String> {
    app.store.list_participants("").unwrap().into_iter().map(|p| p.first_name).collect()
}

fn registration_of(app: &App, event_id: &str, first: &str) -> Registration {
    app.store.registrations_of(event_id).unwrap().into_iter().find(|r| r.first_name == first).unwrap()
}

fn at(iso: &str) -> DateTime<Utc> {
    DateTime::parse_from_rfc3339(iso).unwrap().with_timezone(&Utc)
}

#[tokio::test]
async fn a_sign_up_takes_a_seat_and_mails_the_participant_and_the_host() {
    let (app, inbox, ev) = setup();
    let message = sign_up(&app, "Anton", &ev).await.unwrap();
    let registration = &app.store.registrations_of(&ev).unwrap()[0];
    let event = app.store.event_by_id(&ev).unwrap().unwrap();
    let sent = inbox.lock().unwrap().clone();

    assert!(message.contains("Anton"));
    assert_eq!(registration.first_name, "Anton");
    assert_eq!(registration.email, "anton@example.invalid");
    assert_eq!(registration.status, "registered");
    assert!(registration.confirmation_sent_at.is_some());
    assert_eq!((event.seats_taken, event.available_spots, event.slug.as_str()), (1, 1, "maennerkreis-2099-01-01"));
    assert_eq!(sent.iter().map(|m| m.to.as_str()).collect::<Vec<_>>(), ["anton@example.invalid", "admin@example.invalid"]);
    assert!(sent[0].html.contains("/anmeldung/absagen?token="));
    assert!(sent[0].text.contains("Männerkreis: Donnerstag, 1. Januar 2099, 19:00–21:30 Uhr"));
    assert_eq!(sent[1].subject, "Neue Anmeldung: Männerkreis");
    assert!(sent[1].text.contains(&format!("/admin/termine/{ev}")));
}

#[tokio::test]
async fn the_same_address_twice_a_full_evening_a_past_or_hidden_one_are_refused() {
    let (app, _, ev) = setup();

    sign_up(&app, "Anton", &ev).await.unwrap();
    assert!(refusal(sign_up(&app, "Anton", &ev).await).contains("bereits"));
    sign_up(&app, "Bert", &ev).await.unwrap();
    assert!(refusal(sign_up(&app, "Carl", &ev).await).contains("alle Plätze vergeben"));
    // A refused sign-up leaves nobody behind.
    assert_eq!(first_names(&app), ["Anton", "Bert"]);

    let past = app.store.create_event(&evening("2020-01-01")).unwrap().id;
    let hidden = app.store.create_event(&EventInput { is_published: false, ..evening("2099-02-01") }).unwrap().id;

    assert!(refusal(sign_up(&app, "Dora", &past).await).contains("Termin ist vorbei"));
    assert!(refusal(sign_up(&app, "Emil", &hidden).await).contains("Termin konnte ich nicht finden"));
}

#[tokio::test]
async fn a_mail_that_fails_never_fails_the_sign_up() {
    let failing = Mailer::with_transport(Arc::new(|_| Box::pin(async { Err("smtp down".to_string()) }) as SendFuture));
    let app = App::new(config(), Store::memory(), failing);
    let ev = app.store.create_event(&evening("2099-01-01")).unwrap().id;

    assert!(sign_up(&app, "Anton", &ev).await.unwrap().contains("Anton"));
    assert!(app.store.registrations_of(&ev).unwrap()[0].confirmation_sent_at.is_none());
}

#[tokio::test]
async fn the_cancel_link_frees_the_seat_once_and_the_same_man_can_come_back() {
    let (app, _, ev) = setup();

    sign_up(&app, "Anton", &ev).await.unwrap();
    sign_up(&app, "Bert", &ev).await.unwrap();

    let anton = registration_of(&app, &ev, "Anton");
    let url = url::Url::parse(&cancel_url_for(&app.config, &anton.id, "2099-01-01")).unwrap();
    let token = url.query_pairs().find(|(k, _)| k == "token").unwrap().1.into_owned();

    assert_eq!(cancel_by_token(&app, &token).unwrap(), CancelOutcome::Cancelled);
    assert_eq!(cancel_by_token(&app, &token).unwrap(), CancelOutcome::Already);
    assert_eq!(cancel_by_token(&app, "forged.token").unwrap(), CancelOutcome::Invalid);
    assert!(sign_up(&app, "Carl", &ev).await.unwrap().contains("Carl"));
    assert!(refusal(sign_up(&app, "Anton", &ev).await).contains("alle Plätze vergeben"));

    app.store.set_registration_status(&registration_of(&app, &ev, "Carl").id, true).unwrap();
    sign_up(&app, "Anton", &ev).await.unwrap();
    // One row per person and evening: the cancelled registration was taken up again.
    assert_eq!(app.store.registrations_of(&ev).unwrap().iter().filter(|r| r.first_name == "Anton").count(), 1);
}

#[tokio::test]
async fn the_host_seats_someone_on_a_full_evening_cancels_restores_and_writes_to_everyone() {
    let (app, inbox, ev) = setup();
    let person = |email: &str| Person { first_name: "Carl".into(), email: email.into(), ..Default::default() };

    sign_up(&app, "Anton", &ev).await.unwrap();
    sign_up(&app, "Bert", &ev).await.unwrap();
    assert_eq!(seat_by_hand(&app, &ev, person("carl@example.invalid"), true).await.unwrap(), SeatOutcome::Seated);
    assert_eq!(seat_by_hand(&app, &ev, person("CARL@example.invalid"), false).await.unwrap(), SeatOutcome::Duplicate);
    assert_eq!(app.store.event_by_id(&ev).unwrap().unwrap().seats_taken, 3);

    {
        let sent = inbox.lock().unwrap();
        let last = sent.last().unwrap();

        assert_eq!((last.to.as_str(), last.subject.as_str()), ("carl@example.invalid", "Anmeldebestätigung: Männerkreis"));
    }

    let bert = registration_of(&app, &ev, "Bert");

    app.store.set_registration_status(&bert.id, true).unwrap();
    app.store.set_registration_note(&bert.id, "ruft noch an").unwrap();

    let stored = app.store.registration_by_id(&bert.id).unwrap().unwrap();

    assert_eq!((stored.status.as_str(), stored.note.as_str()), ("cancelled", "ruft noch an"));

    inbox.lock().unwrap().clear();
    assert_eq!(send_event_message(&app, &ev, "Anderer Raum", "Wir sind heute im ersten Stock.\n\n- Klingel links").await.unwrap(), (2, 0));

    {
        let sent = inbox.lock().unwrap();
        let mut to: Vec<&str> = sent.iter().map(|m| m.to.as_str()).collect();

        to.sort();
        assert_eq!(to, ["anton@example.invalid", "carl@example.invalid"]);
        assert!(sent[0].html.contains(r#"<li style="margin:0 0 6px;">Klingel links</li>"#));
        assert!(sent[0].html.contains("/anmeldung/absagen?token="));
    }

    let messages = app.store.messages_of(&ev).unwrap();

    assert_eq!(messages.len(), 1);
    assert_eq!((messages[0].subject.as_str(), messages[0].recipients, messages[0].failed), ("Anderer Raum", 2, 0));

    app.store.set_registration_status(&bert.id, false).unwrap();
    assert_eq!(app.store.registration_by_id(&bert.id).unwrap().unwrap().status, "registered");
    app.store.set_event_published(&ev, false).unwrap();
    assert!(!app.store.event_by_id(&ev).unwrap().unwrap().is_published);
    app.store.delete_registration(&bert.id).unwrap();
    // A person on no list is removed with their last registration.
    assert_eq!(first_names(&app), ["Anton", "Carl"]);
}

#[tokio::test]
async fn reminders_go_out_once_in_the_window_to_seats_that_are_not_cancelled() {
    let (app, inbox, _) = setup();
    // Far in the future, so sign-up never finds the evening past; the clock is passed in below.
    let soon = app.store.create_event(&evening("2099-11-25")).unwrap().id;

    sign_up(&app, "Anton", &soon).await.unwrap();
    sign_up(&app, "Bert", &soon).await.unwrap();
    app.store.set_registration_status(&registration_of(&app, &soon, "Bert").id, true).unwrap();
    inbox.lock().unwrap().clear();

    // 19:00 in Berlin the evening before: "morgen".
    let before = at("2099-11-24T18:00:00.000Z");

    assert_eq!(run_reminders(&app, before).await.unwrap(), 1);
    assert_eq!(inbox.lock().unwrap()[0].subject, "Erinnerung für morgen: Männerkreis");
    assert_eq!(run_reminders(&app, before).await.unwrap(), 0);
    // 03:00 at night: nothing.
    assert_eq!(run_reminders(&app, at("2099-11-25T02:00:00.000Z")).await.unwrap(), 0);
}

#[test]
fn registrations_of_an_evening_past_the_retention_are_deleted_and_people_with_them() {
    let (app, _, ev) = setup();
    let old = app.store.create_event(&evening("2026-09-01")).unwrap().id;
    let person = |first: &str| Person {
        first_name: first.into(),
        last_name: "Teil".into(),
        email: format!("{}@example.invalid", first.to_lowercase()),
        phone: "0170".into(),
    };

    app.store.take_seat(&old, &person("Alt"), false).unwrap().unwrap();
    app.store.take_seat(&old, &person("Treu"), false).unwrap().unwrap();
    app.store.take_seat(&ev, &person("Treu"), false).unwrap().unwrap();

    assert_eq!(run_retention(&app, at("2026-11-24T12:00:00.000Z"), 30).unwrap(), 2);
    assert!(app.store.registrations_of(&old).unwrap().is_empty());
    // Whoever is on another list stays; the event itself stays too.
    assert_eq!(first_names(&app), ["Treu"]);
    assert!(app.store.event_by_id(&old).unwrap().is_some());

    app.store.delete_event(&ev).unwrap();
    assert!(app.store.list_participants("").unwrap().is_empty());
}

#[test]
fn plain_text_becomes_paragraphs_and_lists_escaped() {
    assert_eq!(
        text_to_html("Ein <b>Abend</b>.\nZweite Zeile.\n\n- Ankommen\n- Runde\n\n"),
        "<p>Ein &lt;b&gt;Abend&lt;/b&gt;.<br>Zweite Zeile.</p><ul><li>Ankommen</li><li>Runde</li></ul>"
    );
    assert_eq!(text_to_html(""), "");
}

#[test]
fn phone_numbers_become_call_and_whatsapp_links() {
    let links = phone_links("0170 / 123 45-67").unwrap();

    assert_eq!((links.tel.as_str(), links.whatsapp.as_str()), ("tel:+491701234567", "https://wa.me/491701234567"));
    assert_eq!(phone_links("+43 660 1234567").unwrap().tel, "tel:+436601234567");
    assert_eq!(phone_links("0049 170 1234567").unwrap().tel, "tel:+491701234567");
    assert!(phone_links("").is_none());
}

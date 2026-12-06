//! The mails are the same bytes the TypeScript templates wrote: the fixtures were
//! rendered by `legacy/src/lib/server/mail` for the same events, people and links.
use std::collections::HashMap;

use mens_circle::config::Config;
use mens_circle::mail;
use mens_circle::services::mailer::Message;
use mens_circle::shared::records::{Event, EventRow, Person};
use serde_json::Value;

fn config() -> Config {
    let env: HashMap<String, String> =
        [("APP_URL", "https://example.org"), ("MAIL_CONTACT_ADDRESS", "kontakt@example.org"), ("MAIL_ADMIN_ADDRESS", "admin@example.org")]
            .iter()
            .map(|(k, v)| (k.to_string(), v.to_string()))
            .collect();

    Config::from_env(&env)
}

fn full_event() -> Event {
    Event::from_row(EventRow {
        id: "e1".into(),
        title: "Männerkreis <im> \"Herbst\" & 'mehr'".into(),
        slug: "maennerkreis-2026-11-12".into(),
        description: "Ein Abend im Kreis.\n\nMit Zeit zum Zuhören; <b>ohne</b> Druck.".into(),
        event_date: "2026-11-12".into(),
        start_time: "19:00".into(),
        end_time: "21:30".into(),
        location: "Gemeindehaus St. Jakob".into(),
        location_details: "Eingang über den Hof\nerster Stock".into(),
        street: "Pfarrplatz 1".into(),
        postal_code: "94315".into(),
        city: "Straubing".into(),
        cost_basis: "Spendenbasis (15–25 €)".into(),
        max_participants: 8,
        ..Default::default()
    })
}

fn short_event() -> Event {
    Event::from_row(EventRow {
        id: "e2".into(),
        title: "Kurz".into(),
        slug: "kurz".into(),
        event_date: "2026-03-01".into(),
        start_time: "18:30".into(),
        ..Default::default()
    })
}

fn undated_event() -> Event {
    Event::from_row(EventRow {
        id: "e3".into(),
        title: "Ohne Zeit".into(),
        slug: "ohne-zeit".into(),
        description: "x".into(),
        location: "Wald".into(),
        city: "Bogen".into(),
        max_participants: 5,
        ..Default::default()
    })
}

fn jonas() -> Person {
    Person { first_name: "Jonas".into(), last_name: "Müller".into(), email: "jonas@example.org".into(), phone: "0151 123".into() }
}

fn ben() -> Person {
    Person { first_name: "<Ben>".into(), last_name: "".into(), email: "b&n@example.org".into(), phone: "".into() }
}

const CANCEL_URL: &str = "https://example.org/anmeldung/absagen?t=a&b=\"c\"";

fn assert_fixture(name: &str, m: &Message) {
    let raw = std::fs::read_to_string(format!("{}/tests/fixtures/mail/{name}.json", env!("CARGO_MANIFEST_DIR"))).unwrap();
    let want: Value = serde_json::from_str(&raw).unwrap();

    assert_eq!(m.to, want["to"].as_str().unwrap(), "{name}: to");
    assert_eq!(m.subject, want["subject"].as_str().unwrap(), "{name}: subject");
    assert_eq!(m.text, want["text"].as_str().unwrap(), "{name}: text");
    assert_eq!(m.html, want["html"].as_str().unwrap(), "{name}: html");
}

#[test]
fn the_confirmation_carries_every_fact_and_the_cancel_link() {
    assert_fixture("confirmation-full", &mail::registration_confirmation(&config(), &full_event(), &jonas(), CANCEL_URL));
}

#[test]
fn the_confirmation_without_a_date_shows_what_there_is() {
    assert_fixture("confirmation-without-date", &mail::registration_confirmation(&config(), &undated_event(), &jonas(), ""));
}

#[test]
fn the_reminder_without_a_cancel_link_says_where_to_write() {
    assert_fixture("reminder-today-minimal", &mail::event_reminder(&config(), &short_event(), &ben(), true, ""));
}

#[test]
fn the_admin_notification_names_the_person_and_the_count() {
    assert_fixture("admin-notification", &mail::admin_notification(&config(), &full_event(), &jonas(), 3));
}

#[test]
fn the_hosts_message_keeps_paragraphs_and_lists() {
    let body = "  Hallo zusammen,\n\nwir treffen uns\tim  Saal.\n\n- Decke mitbringen\n- Tee <gibt> es\n\nBis bald & danke ";

    assert_fixture("event-message", &mail::event_message(&config(), &full_event(), &ben(), "Raumänderung <heute>", body, CANCEL_URL));
}

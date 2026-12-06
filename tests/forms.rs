//! The public forms through their JSON endpoints: field messages, refusals in the
//! visitor's words, the honeypot, the rate limit and the purge of the route cache.
mod common;

use axum::http::StatusCode;
use mens_circle::store::EventInput;
use serde_json::Value;

fn json(body: &str) -> Value {
    serde_json::from_str(body).unwrap()
}

fn seed(site: &common::Site, seats: i64) -> String {
    site.app
        .store
        .create_event(&EventInput {
            title: "Männerkreis".into(),
            event_date: "2099-03-01".into(),
            start_time: "19:00".into(),
            max_participants: seats,
            is_published: true,
            ..Default::default()
        })
        .unwrap()
        .id
}

fn person<'a>(id: &'a str, email: &'a str) -> Vec<(&'a str, &'a str)> {
    vec![("event_id", id), ("first_name", "Max"), ("last_name", "Muster"), ("email", email), ("privacy", "on")]
}

#[tokio::test]
async fn registers_once_and_refuses_in_words() {
    let site = common::site();
    let id = seed(&site, 1);

    // A cached page of seats is purged by the sign-up.
    site.get("/api/public/events/maennerkreis-2099-03-01").await;
    assert_eq!(site.app.cache.len(), 1);

    let ok = site.post("/_actions/register", &person(&id, " Max@Example.com "), "").await;

    assert_eq!(ok.status, StatusCode::OK);
    assert_eq!(json(&ok.body)["message"], "Dein Platz ist reserviert, Max. Die Bestätigung kommt per E-Mail.");
    assert_eq!(site.app.cache.len(), 0);
    assert_eq!(site.inbox.lock().unwrap().len(), 2, "confirmation and the host's note");

    let twice = site.post("/_actions/register", &person(&id, "max@example.com"), "").await;

    assert_eq!(twice.status, StatusCode::CONFLICT);
    assert_eq!(json(&twice.body)["message"], "Du bist für diesen Termin bereits angemeldet.");

    let full = site.post("/_actions/register", &person(&id, "tom@example.com"), "").await;

    assert_eq!(json(&full.body)["message"], "Für diesen Termin sind alle Plätze vergeben.");
}

#[tokio::test]
async fn field_messages_and_the_honeypot() {
    let site = common::site();
    let id = seed(&site, 8);
    let bad = site.post("/_actions/register", &[("event_id", id.as_str()), ("first_name", " "), ("email", "max@")], "").await;
    let body = json(&bad.body);

    assert_eq!(bad.status, StatusCode::BAD_REQUEST);
    assert_eq!(body["fields"]["first_name"], "Bitte gib deinen Vornamen an.");
    assert_eq!(body["fields"]["last_name"], "Bitte gib deinen Nachnamen an.");
    assert_eq!(body["fields"]["email"], "Bitte prüfe, ob deine E-Mail-Adresse richtig geschrieben ist.");
    assert_eq!(body["fields"]["privacy"], "Bitte setze das Häkchen bei der Datenschutzerklärung.");

    let mut bot = person(&id, "bot@example.com");

    bot.push(("website", "https://spam.example"));

    let fake = site.post("/_actions/register", &bot, "").await;

    assert_eq!(fake.status, StatusCode::OK);
    assert_eq!(site.app.store.registrations_of(&id).unwrap().len(), 0, "a bot takes no seat");
}

#[tokio::test]
async fn voices_wait_unpublished_and_are_rate_limited() {
    let site = common::site();
    let form = [("quote", "Ein Abend, der nachwirkt."), ("author_name", "Stefan"), ("privacy", "on")];

    for _ in 0..3 {
        assert_eq!(site.post("/_actions/submitTestimonial", &form, "").await.status, StatusCode::OK);
    }

    assert_eq!(site.post("/_actions/submitTestimonial", &form, "").await.status, StatusCode::TOO_MANY_REQUESTS);
    assert_eq!(site.app.store.published_testimonials(10).unwrap().len(), 0);
    assert_eq!(site.app.store.list_testimonials().unwrap().len(), 3);

    let short = site.post("/_actions/submitTestimonial", &[("quote", "kurz"), ("privacy", "on")], "").await;

    assert_eq!(json(&short.body)["fields"]["quote"], "Dein Text braucht mindestens 10 Zeichen.");
}

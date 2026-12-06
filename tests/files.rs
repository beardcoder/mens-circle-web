//! The files of an evening (calendar entry, flyer), the next evening's flyer and the
//! newsletter action.
mod common;

use axum::http::StatusCode;
use mens_circle::store::EventInput;

fn seed(site: &common::Site, date: &str) -> String {
    site.app
        .store
        .create_event(&EventInput {
            title: "Männerkreis".into(),
            event_date: date.into(),
            start_time: "19:00".into(),
            location: "Straubing".into(),
            max_participants: 8,
            is_published: true,
            ..Default::default()
        })
        .unwrap()
        .slug
}

#[tokio::test]
async fn the_calendar_file_is_served_inline() {
    let site = common::site();
    let slug = seed(&site, "2099-03-01");
    let res = site.get(&format!("/api/public/events/{slug}/ics")).await;

    assert_eq!(res.status, StatusCode::OK);
    assert!(res.header("content-type").starts_with("text/calendar"));
    assert!(res.header("content-disposition").starts_with("inline; filename=\"maennerkreis-"));
    assert!(res.body.contains("BEGIN:VEVENT"));

    let missing = site.get("/api/public/events/nope/ics").await;

    assert_eq!(missing.status, StatusCode::NOT_FOUND);
    assert_eq!(missing.header("cache-control"), "no-store");
}

#[tokio::test]
async fn the_flyer_and_the_next_one() {
    let site = common::site();
    let none = site.get("/flyer.pdf").await;

    assert_eq!(none.status, StatusCode::NOT_FOUND);
    assert_eq!(none.body, "Der nächste Termin steht noch aus.");

    let slug = seed(&site, "2099-03-01");
    let next = site.get("/flyer.pdf").await;

    assert_eq!(next.status, StatusCode::FOUND);
    assert_eq!(next.header("location"), format!("/event/{slug}/flyer.pdf"));

    let pdf = site.get(&format!("/event/{slug}/flyer.pdf")).await;

    assert_eq!(pdf.status, StatusCode::OK);
    assert_eq!(pdf.header("content-type"), "application/pdf");
    assert!(pdf.body.starts_with("%PDF"));

    let missing = site.get("/event/nope/flyer.pdf").await;

    assert_eq!(missing.status, StatusCode::NOT_FOUND);
    assert_eq!(missing.header("cache-control"), "no-store");
}

#[tokio::test]
async fn the_newsletter_without_listmonk() {
    let site = common::site();
    let bad = site.post("/_actions/subscribeNewsletter", &[("email", "kein-mail")], "").await;

    assert_eq!(bad.status, StatusCode::BAD_REQUEST);

    let bot = site.post("/_actions/subscribeNewsletter", &[("email", "a@b.de"), ("website", "x")], "").await;

    assert_eq!(bot.status, StatusCode::OK);

    let down = site.post("/_actions/subscribeNewsletter", &[("email", "a@b.de")], "").await;

    assert_eq!(down.status, StatusCode::BAD_GATEWAY);
    assert!(down.body.contains("Verteiler"));
}

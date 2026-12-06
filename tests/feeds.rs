//! The sitemaps, llms.txt, the live seats as JSON and the mail fonts.
mod common;

use axum::http::StatusCode;
use mens_circle::store::EventInput;

fn evening(title: &str, day: &str, seats: i64, published: bool) -> EventInput {
    EventInput {
        title: title.into(),
        event_date: day.into(),
        start_time: "19:00".into(),
        end_time: "21:30".into(),
        max_participants: seats,
        is_published: published,
        ..Default::default()
    }
}

#[tokio::test]
async fn sitemaps_list_pages_and_published_events() {
    let site = common::site();

    site.app.store.create_event(&evening("Männerkreis", "2099-03-01", 8, true)).unwrap();
    site.app.store.create_event(&evening("Entwurf", "2099-04-01", 8, false)).unwrap();

    let index = site.get("/sitemap-index.xml").await;

    assert!(index.body.contains("<loc>https://mens-circle.de/sitemap-events.xml</loc>"));

    let pages = site.get("/sitemap-0.xml").await.body;

    assert!(pages.contains("<loc>https://mens-circle.de/impressum</loc>"));
    assert!(!pages.contains("/admin") && !pages.contains("/anmeldung"));

    let events = site.get("/sitemap-events.xml").await;

    assert_eq!(events.header("cache-control"), "public, max-age=3600, must-revalidate");
    assert!(events.body.contains("<loc>https://mens-circle.de/event/maennerkreis-2099-03-01</loc>"));
    assert!(!events.body.contains("entwurf"));

    let moved = site.get("/sitemap.xml").await;

    assert_eq!((moved.status, moved.header("location")), (StatusCode::MOVED_PERMANENTLY, "/sitemap-index.xml"));
    assert!(site.get("/llms.txt").await.body.starts_with("# Männerkreis Niederbayern\n"));
}

#[tokio::test]
async fn live_seats_as_json_and_through_the_route_cache() {
    let site = common::site();

    site.app.store.create_event(&evening("Männerkreis", "2099-03-01", 8, true)).unwrap();

    let first = site.get("/api/public/events/maennerkreis-2099-03-01").await;
    let json: serde_json::Value = serde_json::from_str(&first.body).unwrap();

    assert_eq!(first.header("cache-control"), "public, max-age=0, must-revalidate");
    assert_eq!(first.header("x-route-cache"), "MISS");
    assert_eq!(json["view"]["facts"]["seats"], "8 von 8 Plätzen frei");
    assert_eq!(json["availableSpots"], 8);
    assert!(json.get("street").is_none(), "no address in the public data");

    let hit = site.get("/api/public/events/maennerkreis-2099-03-01").await;

    assert_eq!(hit.header("x-route-cache"), "HIT");
    assert_eq!(hit.body, first.body);

    site.app.cache.purge();
    assert_eq!(site.get("/api/public/events/maennerkreis-2099-03-01").await.header("x-route-cache"), "MISS");

    let missing = site.get("/api/public/events/nope").await;

    assert_eq!((missing.status, missing.header("cache-control")), (StatusCode::NOT_FOUND, "no-store"));
}

#[tokio::test]
async fn mail_fonts_for_listmonk() {
    let site = common::site();
    let font = site.get("/fonts/mail/public-sans.woff2").await;

    assert_eq!(font.header("access-control-allow-origin"), "*");
    assert_eq!(font.header("content-type"), "font/woff2");
    assert_eq!(site.get("/fonts/mail/other.woff2").await.status, StatusCode::NOT_FOUND);
}

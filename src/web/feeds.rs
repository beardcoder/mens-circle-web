//! What the site serves besides pages: the sitemaps, llms.txt, the live seats of an
//! evening as JSON and the mail fonts for listmonk.
use axum::Router;
use axum::extract::{Path, State};
use axum::http::{StatusCode, header};
use axum::response::{IntoResponse, Response};
use axum::routing::get;
use serde_json::json;

use super::respond;
use crate::app::AppState;
use crate::services::content::{EventState, PublicEvent, event_state, public_event, published_events};
use crate::shared::html::escape_html;
use crate::shared::site::site;

/// The pages every crawler should know, besides the events (sitemap-events.xml).
/// The back office, the cancel page and the 404 stay out.
const PAGES: [&str; 6] = ["/", "/datenschutz", "/event", "/impressum", "/teile-deine-erfahrung", "/warum-ich-den-maennerkreis-leite"];

fn xml(body: String, cache: &'static str) -> Response {
    ([(header::CONTENT_TYPE, "application/xml; charset=utf-8"), (header::CACHE_CONTROL, cache)], body).into_response()
}

async fn sitemap_index(State(app): State<AppState>) -> Response {
    let base = &app.config.app_url;

    xml(
        format!(
            r#"<?xml version="1.0" encoding="UTF-8"?><sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"><sitemap><loc>{base}/sitemap-events.xml</loc></sitemap><sitemap><loc>{base}/sitemap-0.xml</loc></sitemap></sitemapindex>"#
        ),
        "public, max-age=0",
    )
}

async fn sitemap_pages(State(app): State<AppState>) -> Response {
    let urls: String = PAGES.iter().map(|p| format!("<url><loc>{}{p}</loc></url>", escape_html(&app.config.app_url))).collect();

    xml(
        format!(r#"<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">{urls}</urlset>"#),
        "public, max-age=0",
    )
}

/// Every published event page, past ones included (the sitemap is their only link).
async fn sitemap_events(State(app): State<AppState>) -> Response {
    let Some(events) = published_events(&app.store) else {
        return respond::no_store(respond::text(StatusCode::SERVICE_UNAVAILABLE, "unavailable"));
    };
    // An unescaped `&` from a hand-set slug would make the whole document unparseable.
    let urls: String = events
        .iter()
        .map(|e| {
            let lastmod = chrono::DateTime::parse_from_rfc3339(&e.updated_at)
                .map(|d| d.with_timezone(&chrono::Utc).format("%Y-%m-%dT%H:%M:%S%.3fZ").to_string())
                .unwrap_or_default();

            format!(
                "<url><loc>{}</loc><lastmod>{lastmod}</lastmod></url>",
                escape_html(&format!("{}/event/{}", app.config.app_url, e.slug))
            )
        })
        .collect();

    // A urlset with no children is valid, so an empty calendar yields an empty
    // sitemap rather than a 404 the crawler logs as an error. Crawlers may keep it an hour.
    respond::cached(xml(
        format!(r#"<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">{urls}</urlset>"#),
        "public, max-age=3600, must-revalidate",
    ))
}

async fn llms(State(app): State<AppState>) -> Response {
    let s = site();
    let url = |path: &str| format!("{}{path}", app.config.app_url);
    let body = format!(
        "# {}\n\n> {}\n\n## Seiten\n\n- [Männerkreis in Straubing]({}): Ablauf der Treffen, Atemübungen und die Absprachen für Gespräche im Kreis.\n- [Termine und Anmeldung]({}): Hier stehen die nächsten Treffen, die Treffpunkte und die freien Plätze.\n- [Warum ich den Männerkreis leite]({}): Markus Sommer über die Gründung des Kreises und seine Rolle in der Runde.\n",
        s.site_name,
        s.description,
        url("/"),
        url("/event"),
        url("/warum-ich-den-maennerkreis-leite"),
    );

    ([(header::CONTENT_TYPE, "text/plain; charset=utf-8"), (header::CACHE_CONTROL, "public, max-age=0")], body).into_response()
}

/// The JSON shape of an evening's public data: only what the page shows anyway.
pub fn public_event_json(e: &PublicEvent) -> serde_json::Value {
    let v = &e.view;

    json!({
        "id": e.id,
        "slug": e.slug,
        "view": {
            "state": v.state.as_str(),
            "kicker": v.kicker,
            "title": [v.title.0, v.title.1],
            "datetime": v.datetime,
            "facts": { "time": v.facts.time, "place": v.facts.place, "fee": v.facts.fee, "seats": v.facts.seats },
            "seats": v.seats.map(|s| json!({ "total": s.total, "free": s.free })),
            "action": v.action.as_ref().map(|a| json!({ "label": a.label, "href": a.href })),
        },
        "availableSpots": e.available_spots,
        "maxParticipants": e.max_participants,
        "isPast": e.is_past,
    })
}

fn api_failure(status: StatusCode, message: &str) -> Response {
    (status, [(header::CACHE_CONTROL, "no-store")], axum::Json(json!({ "message": message }))).into_response()
}

/// Live seats of one evening; the page renders the same snapshot first.
async fn event_api(State(app): State<AppState>, Path(slug): Path<String>) -> Response {
    match event_state(&app.store, &slug) {
        EventState::NotFound => api_failure(StatusCode::NOT_FOUND, "Dieser Termin wurde nicht gefunden."),
        EventState::Unavailable => api_failure(StatusCode::SERVICE_UNAVAILABLE, "Der Termin ist gerade nicht abrufbar."),
        EventState::Ok(event) => respond::cached(axum::Json(public_event_json(&public_event(&event))).into_response()),
    }
}

/// Big Shoulders Display and Public Sans, the faces the mail templates load; the
/// external listmonk browser view needs cross-origin access.
async fn mail_font(Path(font): Path<String>) -> Response {
    let bytes: &'static [u8] = match font.as_str() {
        "big-shoulders-display.woff2" => include_bytes!("../../assets/mail/big-shoulders-display.woff2"),
        "public-sans.woff2" => include_bytes!("../../assets/mail/public-sans.woff2"),
        _ => return StatusCode::NOT_FOUND.into_response(),
    };

    (
        [
            (header::CONTENT_TYPE, "font/woff2"),
            (header::ACCESS_CONTROL_ALLOW_ORIGIN, "*"),
            (header::CACHE_CONTROL, "public, max-age=604800, stale-while-revalidate=2592000"),
        ],
        bytes,
    )
        .into_response()
}

pub fn routes() -> Router<AppState> {
    Router::new()
        .route("/sitemap-index.xml", get(sitemap_index))
        .route("/sitemap-0.xml", get(sitemap_pages))
        .route("/sitemap-events.xml", get(sitemap_events))
        .route("/sitemap.xml", get(|| async { respond::redirect(StatusCode::MOVED_PERMANENTLY, "/sitemap-index.xml") }))
        .route("/llms.txt", get(llms))
        .route("/api/public/events/{slug}", get(event_api))
        .route("/fonts/mail/{font}", get(mail_font))
}

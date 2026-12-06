//! Files made for one evening: its calendar entry and its A4 flyer, plus the flyer
//! of the next evening. Both carry the venue's full address, which the event page
//! shows too.
use axum::Router;
use axum::extract::{Path, State};
use axum::http::{HeaderValue, StatusCode, header};
use axum::response::{IntoResponse, Response};
use axum::routing::get;
use chrono::Utc;

use super::respond;
use crate::app::AppState;
use crate::services::content::{EventState, event_state, upcoming_events};
use crate::services::flyer;
use crate::shared::ics::{IcsFile, event_ics};

fn refusal(status: StatusCode, message: &'static str) -> Response {
    let mut response = respond::text(status, message);

    response.headers_mut().insert(header::CACHE_CONTROL, HeaderValue::from_static("no-store"));
    response
}

/// The evening as a calendar file. The event page's "Apple/Outlook" button and the
/// confirmation mails link here. Served `inline` from a real URL: iOS Safari hands a
/// `text/calendar` response to the Calendar app, but cannot open a `data:` link.
async fn ics(State(app): State<AppState>, Path(slug): Path<String>) -> Response {
    let file = match event_state(&app.store, &slug) {
        EventState::Ok(event) => event_ics(&event, &app.config.app_url, Utc::now()),
        _ => None,
    };

    match file {
        Some(file) => (
            [(header::CONTENT_TYPE, IcsFile::CONTENT_TYPE.to_string()), (header::CONTENT_DISPOSITION, file.content_disposition())],
            file.body,
        )
            .into_response(),
        None => refusal(StatusCode::NOT_FOUND, "Not found"),
    }
}

/// The evening's A4 flyer, shown inline.
async fn flyer_pdf(State(app): State<AppState>, Path(slug): Path<String>) -> Response {
    let event = match event_state(&app.store, &slug) {
        EventState::Ok(event) => event,
        EventState::NotFound => return refusal(StatusCode::NOT_FOUND, flyer::NOT_FOUND_MESSAGE),
        EventState::Unavailable => return refusal(StatusCode::SERVICE_UNAVAILABLE, flyer::UNAVAILABLE_MESSAGE),
    };
    let site_url = app.config.app_url.clone();
    let slug = event.slug.clone();
    // Drawing a PDF is CPU work: off the request threads.
    let pdf = tokio::task::spawn_blocking(move || flyer::render_flyer(&event, &site_url)).await;

    match pdf {
        Ok(Ok(bytes)) => (
            [(header::CONTENT_TYPE, flyer::CONTENT_TYPE.to_string()), (header::CONTENT_DISPOSITION, flyer::content_disposition(&slug))],
            bytes,
        )
            .into_response(),
        Ok(Err(err)) => {
            tracing::error!("[flyer] {err}");
            refusal(StatusCode::SERVICE_UNAVAILABLE, flyer::UNAVAILABLE_MESSAGE)
        }
        Err(err) => {
            tracing::error!("[flyer] {err}");
            refusal(StatusCode::SERVICE_UNAVAILABLE, flyer::UNAVAILABLE_MESSAGE)
        }
    }
}

/// The flyer of the next evening, by redirect; 404 while none is planned.
async fn next_flyer(State(app): State<AppState>) -> Response {
    match upcoming_events(&app.store, 1) {
        Some(events) => match events.first() {
            Some(next) => respond::redirect(StatusCode::FOUND, &format!("/event/{}/flyer.pdf", next.slug)),
            None => refusal(StatusCode::NOT_FOUND, "Der nächste Termin steht noch aus."),
        },
        None => refusal(StatusCode::SERVICE_UNAVAILABLE, "Die Termine konnten gerade nicht geladen werden."),
    }
}

pub fn routes() -> Router<AppState> {
    Router::new()
        .route("/api/public/events/{slug}/ics", get(ics))
        .route("/event/{slug}/flyer.pdf", get(flyer_pdf))
        .route("/flyer.pdf", get(next_flyer))
}

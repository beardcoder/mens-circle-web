//! The HTTP side: the router, the middleware every request passes, static files, the
//! route cache and the shared responses.
use std::net::SocketAddr;

use axum::Router;
use axum::extract::connect_info::ConnectInfo;
use axum::extract::{DefaultBodyLimit, FromRequestParts, State};
use axum::http::request::Parts;
use axum::http::{HeaderValue, Method, StatusCode, Uri, header};
use axum::response::{IntoResponse, Response};
use axum::routing::get;

use crate::app::AppState;

pub mod assets;
pub mod cache_policy;
pub mod feeds;
pub mod files;
pub mod forms;
pub mod middleware;
pub mod respond;
pub mod route_cache;
pub mod security;

/// Form bodies are small; a megabyte is plenty.
const BODY_LIMIT: usize = 1_048_576;

/// The socket's peer address, when the server knows it (tests may not).
pub struct Peer(pub Option<SocketAddr>);

impl<S: Send + Sync> FromRequestParts<S> for Peer {
    type Rejection = std::convert::Infallible;

    async fn from_request_parts(parts: &mut Parts, _: &S) -> Result<Self, Self::Rejection> {
        Ok(Peer(parts.extensions.get::<ConnectInfo<SocketAddr>>().map(|c| c.0)))
    }
}

/// Retired URLs, permanently moved.
const REDIRECTS: [(&str, &str); 5] =
    [("/events", "/event"), ("/ueber-uns", "/#abend"), ("/home", "/"), ("/atemuebung", "/"), ("/atemuebung/app", "/")];

/// Readiness probe, polled every 30 s by the Docker HEALTHCHECK: `ok` only while the
/// database answers a query; a broken volume or file is a 503.
async fn health(State(app): State<AppState>, method: Method) -> Response {
    let answers = app.store.database_answers();
    let status = if answers { StatusCode::OK } else { StatusCode::SERVICE_UNAVAILABLE };
    let body = match (method == Method::HEAD, answers) {
        (true, _) => "",
        (false, true) => "ok",
        (false, false) => "database unavailable",
    };

    (status, [(header::CONTENT_TYPE, "text/plain; charset=utf-8"), (header::CACHE_CONTROL, "no-store")], body).into_response()
}

/// Unmatched paths: a trailing slash is dropped (`trailingSlash: never`), retired
/// URLs are redirected, everything else gets the 404 page.
async fn fallback(State(app): State<AppState>, uri: Uri) -> Response {
    let path = uri.path();

    if path.len() > 1 && path.ends_with('/') {
        let trimmed = path.trim_end_matches('/');
        let target = match uri.query() {
            Some(q) => format!("{}?{q}", if trimmed.is_empty() { "/" } else { trimmed }),
            None => if trimmed.is_empty() { "/" } else { trimmed }.to_string(),
        };

        return respond::redirect(StatusCode::MOVED_PERMANENTLY, &target);
    }

    if let Some((_, to)) = REDIRECTS.iter().find(|(from, _)| *from == path) {
        return respond::redirect(StatusCode::MOVED_PERMANENTLY, to);
    }

    if let Some(slug) = path.strip_prefix("/events/").filter(|s| !s.is_empty() && !s.contains('/')) {
        return respond::redirect(StatusCode::MOVED_PERMANENTLY, &format!("/event/{slug}"));
    }

    not_found(&app)
}

/// The 404 page.
pub fn not_found(_app: &AppState) -> Response {
    let mut res = respond::text(StatusCode::NOT_FOUND, "Seite nicht gefunden");

    res.headers_mut().insert(header::CACHE_CONTROL, HeaderValue::from_static("public, max-age=0"));
    res
}

/// The whole site.
pub fn router(app: AppState) -> Router {
    Router::new()
        .route("/health", get(health))
        .merge(feeds::routes())
        .merge(forms::routes())
        .merge(files::routes())
        .fallback(fallback)
        .layer(DefaultBodyLimit::max(BODY_LIMIT))
        .layer(axum::middleware::from_fn_with_state(app.clone(), middleware::site))
        .with_state(app)
}

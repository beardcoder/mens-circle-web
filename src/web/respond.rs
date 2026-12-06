//! Responses the handlers share: rendered pages (with or without the route cache),
//! redirects and the plain refusals.
use axum::http::{HeaderValue, StatusCode, header};
use axum::response::{IntoResponse, Response};
use maud::Markup;

use super::cache_policy::PRIVATE_NO_STORE;
use super::route_cache::PublicCache;

/// A rendered page; the middleware gives it the route's cache policy.
pub fn page(status: StatusCode, markup: Markup) -> Response {
    (status, [(header::CONTENT_TYPE, "text/html; charset=utf-8")], markup.into_string()).into_response()
}

/// A public page after complete reads: the route cache may keep it.
pub fn cached(mut response: Response) -> Response {
    response.extensions_mut().insert(PublicCache);
    response
}

/// Never stored, by the route cache, the browser or Cloudflare.
pub fn no_store(mut response: Response) -> Response {
    response.headers_mut().insert(header::CACHE_CONTROL, HeaderValue::from_static(PRIVATE_NO_STORE));
    response
}

pub fn redirect(status: StatusCode, location: &str) -> Response {
    (status, [(header::LOCATION, location.to_string())]).into_response()
}

/// 303 See Other: the answer to a form POST.
pub fn see_other(location: &str) -> Response {
    redirect(StatusCode::SEE_OTHER, location)
}

pub fn text(status: StatusCode, body: &'static str) -> Response {
    (status, [(header::CONTENT_TYPE, "text/plain; charset=utf-8")], body).into_response()
}

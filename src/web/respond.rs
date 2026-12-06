//! Responses the handlers share: rendered pages (with or without the route cache),
//! redirects and the plain refusals.
use actix_web::HttpResponse;
use actix_web::http::StatusCode;
use actix_web::http::header::{self, ContentType};
use maud::Markup;

use super::cache_policy::PRIVATE_NO_STORE;
use super::route_cache::PublicCache;

/// A rendered page; the middleware gives it the route's cache policy.
pub fn page(status: StatusCode, markup: Markup) -> HttpResponse {
    HttpResponse::build(status).content_type(ContentType::html()).body(markup.into_string())
}

/// A public page after complete reads: the route cache may keep it.
pub fn cached(mut response: HttpResponse) -> HttpResponse {
    response.extensions_mut().insert(PublicCache);
    response
}

/// Never stored, by the route cache, the browser or Cloudflare.
pub fn no_store(mut response: HttpResponse) -> HttpResponse {
    response.headers_mut().insert(header::CACHE_CONTROL, header::HeaderValue::from_static(PRIVATE_NO_STORE));
    response
}

pub fn redirect(status: StatusCode, location: &str) -> HttpResponse {
    HttpResponse::build(status).insert_header((header::LOCATION, location)).finish()
}

/// 303 See Other: the answer to a form POST.
pub fn see_other(location: &str) -> HttpResponse {
    redirect(StatusCode::SEE_OTHER, location)
}

pub fn text(status: StatusCode, body: &'static str) -> HttpResponse {
    HttpResponse::build(status).content_type(ContentType::plaintext()).body(body)
}

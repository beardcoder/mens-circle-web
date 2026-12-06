//! What every request passes: static files, the route cache, the CSRF guard, the
//! back office's door, the cache policy of rendered responses and the security headers.
use axum::body::{Body, to_bytes};
use axum::extract::{Request, State};
use axum::http::{HeaderMap, HeaderValue, Method, StatusCode, header};
use axum::middleware::Next;
use axum::response::{IntoResponse, Response};

use super::route_cache::PublicCache;
use super::{assets, cache_policy, security};
use crate::app::AppState;
use crate::services::{encode_uri_component, session};

const LOGIN: &str = "/admin/login";
/// Rendered pages are small; anything bigger is not a page.
const MAX_CACHED_BODY: usize = 4 * 1024 * 1024;

fn safe(method: &Method) -> bool {
    matches!(*method, Method::GET | Method::HEAD | Method::OPTIONS)
}

/// The origin check for every write, the back office included: a write that names no
/// origin or another site's is refused before any handler sees it. It accepts the
/// public origin (`APP_URL`) and the host the request was sent to. Never remove it.
pub fn cross_site_write(method: &Method, headers: &HeaderMap, public_origin: &str) -> bool {
    if safe(method) {
        return false;
    }

    let Some(origin) = headers.get(header::ORIGIN).and_then(|v| v.to_str().ok()) else {
        return true;
    };

    if origin == public_origin {
        return false;
    }

    let host = headers.get(header::HOST).and_then(|v| v.to_str().ok());

    match url::Url::parse(origin) {
        Ok(url) => {
            let origin_host = match url.port() {
                Some(port) => format!("{}:{port}", url.host_str().unwrap_or("")),
                None => url.host_str().unwrap_or("").to_string(),
            };

            Some(origin_host.as_str()) != host
        }
        Err(_) => true,
    }
}

fn is_admin(path: &str) -> bool {
    path == "/admin" || path.starts_with("/admin/")
}

fn finish(mut res: Response, page_csp: &str) -> Response {
    let status = res.status().as_u16();
    let headers = res.headers_mut();

    // A response without a policy of its own is revalidated.
    if !headers.contains_key(header::CACHE_CONTROL) && matches!(status, 200 | 206 | 304) {
        headers.insert(header::CACHE_CONTROL, HeaderValue::from_static("public, max-age=0"));
    }

    security::apply(headers, page_csp);
    res
}

fn private(mut res: Response) -> Response {
    res.headers_mut().insert(header::CACHE_CONTROL, HeaderValue::from_static(cache_policy::PRIVATE_NO_STORE));
    res
}

pub async fn site(State(app): State<AppState>, req: Request, next: Next) -> Response {
    let path = req.uri().path().to_string();
    let method = req.method().clone();
    let readable = method == Method::GET || method == Method::HEAD;

    if let Some(file) = assets::serve(&method, &path, req.headers()) {
        return finish(file, &app.page_csp);
    }

    if readable && let Some(hit) = app.cache.get(&path) {
        let mut res = if method == Method::HEAD { Response::new(Body::empty()) } else { Response::new(Body::from(hit.body)) };

        *res.status_mut() = hit.status;
        *res.headers_mut() = hit.headers;
        res.headers_mut().insert("x-route-cache", HeaderValue::from_static("HIT"));

        return finish(res, &app.page_csp);
    }

    if cross_site_write(&method, req.headers(), &app.config.app_url) {
        let refusal = (
            StatusCode::FORBIDDEN,
            [(header::CONTENT_TYPE, "text/plain; charset=utf-8")],
            "Cross-site POST form submissions are forbidden",
        );

        return finish(private(refusal.into_response()), &app.page_csp);
    }

    // Everything under /admin but the sign-in itself needs a session.
    if is_admin(&path) && path != LOGIN {
        let token = req.headers().get(header::COOKIE).and_then(|v| v.to_str().ok()).and_then(session::token_from_cookies);

        if !session::signed_in(&app.config, &app.store, token.as_deref()) {
            let refusal = if safe(&method) {
                (StatusCode::FOUND, [(header::LOCATION, format!("{LOGIN}?weiter={}", encode_uri_component(&path)))]).into_response()
            } else {
                (StatusCode::UNAUTHORIZED, [(header::CONTENT_TYPE, "text/plain; charset=utf-8")], "Nicht angemeldet").into_response()
            };

            return finish(private(refusal), &app.page_csp);
        }
    }

    let mut res = next.run(req).await;

    if !res.headers().contains_key(header::CACHE_CONTROL) {
        res.headers_mut().insert(header::CACHE_CONTROL, HeaderValue::from_static(cache_policy::for_route(&path)));
    }

    let storable = method == Method::GET && res.status() == StatusCode::OK && res.extensions().get::<PublicCache>().is_some();

    if !storable {
        return finish(res, &app.page_csp);
    }

    // Kept as bytes: a hit is served with the headers stored on its miss.
    let (mut parts, body) = res.into_parts();
    let Ok(bytes) = to_bytes(body, MAX_CACHED_BODY).await else {
        return finish(StatusCode::INTERNAL_SERVER_ERROR.into_response(), &app.page_csp);
    };

    app.cache.put(&path, parts.status, parts.headers.clone(), bytes.clone());
    parts.headers.insert("x-route-cache", HeaderValue::from_static("MISS"));

    finish(Response::from_parts(parts, Body::from(bytes)), &app.page_csp)
}

#[cfg(test)]
mod tests {
    use super::*;

    fn headers(pairs: &[(&'static str, &'static str)]) -> HeaderMap {
        pairs.iter().map(|(k, v)| (header::HeaderName::from_static(k), HeaderValue::from_static(v))).collect()
    }

    #[test]
    fn refuses_writes_from_elsewhere() {
        let site = "https://mens-circle.de";

        assert!(!cross_site_write(&Method::GET, &headers(&[]), site));
        assert!(cross_site_write(&Method::POST, &headers(&[]), site), "no origin");
        assert!(!cross_site_write(&Method::POST, &headers(&[("origin", "https://mens-circle.de")]), site));
        assert!(!cross_site_write(&Method::POST, &headers(&[("origin", "http://127.0.0.1:4321"), ("host", "127.0.0.1:4321")]), site));
        assert!(cross_site_write(&Method::POST, &headers(&[("origin", "https://evil.example"), ("host", "mens-circle.de")]), site));
        assert!(cross_site_write(&Method::POST, &headers(&[("origin", "null"), ("host", "mens-circle.de")]), site));
    }
}

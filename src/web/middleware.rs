//! What every request passes: static files, the route cache, the CSRF guard, the
//! back office's door, the cache policy of rendered responses and the security headers.
use actix_web::body::{BoxBody, MessageBody, to_bytes};
use actix_web::dev::{ServiceRequest, ServiceResponse};
use actix_web::http::header::{self, HeaderValue};
use actix_web::http::{Method, StatusCode};
use actix_web::middleware::Next;
use actix_web::{Error, HttpResponse, web};

use super::route_cache::PublicCache;
use super::{assets, cache_policy, security};
use crate::app::App;
use crate::services::{encode_uri_component, session};

const LOGIN: &str = "/admin/login";

fn safe(method: &Method) -> bool {
    matches!(*method, Method::GET | Method::HEAD | Method::OPTIONS)
}

/// The origin check for every write, the back office included: a write that names no
/// origin or another site's is refused before any handler sees it. It accepts the
/// public origin (`APP_URL`) and the host the request was sent to. Never remove it.
fn cross_site_write(req: &ServiceRequest, public_origin: &str) -> bool {
    if safe(req.method()) {
        return false;
    }

    let Some(origin) = req.headers().get(header::ORIGIN).and_then(|v| v.to_str().ok()) else {
        return true;
    };

    if origin == public_origin {
        return false;
    }

    let host = req.headers().get(header::HOST).and_then(|v| v.to_str().ok());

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

fn finish(mut res: ServiceResponse<BoxBody>, page_csp: &str) -> ServiceResponse<BoxBody> {
    let status = res.status();
    let headers = res.headers_mut();

    // A response without a policy of its own is revalidated.
    if !headers.contains_key(header::CACHE_CONTROL) && matches!(status.as_u16(), 200 | 206 | 304) {
        headers.insert(header::CACHE_CONTROL, HeaderValue::from_static("public, max-age=0"));
    }

    security::apply(headers, page_csp);
    res
}

pub async fn site(req: ServiceRequest, next: Next<impl MessageBody + 'static>) -> Result<ServiceResponse<BoxBody>, Error> {
    let app = req.app_data::<web::Data<App>>().expect("app data").clone();
    let path = req.path().to_string();
    let method = req.method().clone();
    let readable = method == Method::GET || method == Method::HEAD;

    if let Some(file) = assets::serve(&method, &path, req.headers()) {
        return Ok(finish(req.into_response(file), &app.page_csp));
    }

    if readable {
        if let Some(hit) = app.cache.get(&path) {
            let mut response = HttpResponse::build(hit.status);

            for (name, value) in hit.headers.iter() {
                response.append_header((name.clone(), value.clone()));
            }

            response.insert_header(("x-route-cache", "HIT"));

            let response = if method == Method::HEAD { response.finish() } else { response.body(hit.body) };

            return Ok(finish(req.into_response(response), &app.page_csp));
        }
    }

    if cross_site_write(&req, &app.config.app_url) {
        let refusal = HttpResponse::Forbidden()
            .insert_header((header::CACHE_CONTROL, cache_policy::PRIVATE_NO_STORE))
            .content_type("text/plain; charset=utf-8")
            .body("Cross-site POST form submissions are forbidden");

        return Ok(finish(req.into_response(refusal), &app.page_csp));
    }

    // Everything under /admin but the sign-in itself needs a session.
    if is_admin(&path) && path != LOGIN {
        let token = req.headers().get(header::COOKIE).and_then(|v| v.to_str().ok()).and_then(session::token_from_cookies);

        if !session::signed_in(&app.config, &app.store, token.as_deref()) {
            let refusal = if safe(&method) {
                HttpResponse::Found().insert_header((header::LOCATION, format!("{LOGIN}?weiter={}", encode_uri_component(&path)))).finish()
            } else {
                HttpResponse::Unauthorized().content_type("text/plain; charset=utf-8").body("Nicht angemeldet")
            };
            let mut res = req.into_response(refusal);

            res.headers_mut().insert(header::CACHE_CONTROL, HeaderValue::from_static(cache_policy::PRIVATE_NO_STORE));

            return Ok(finish(res, &app.page_csp));
        }
    }

    let mut res = next.call(req).await?.map_into_boxed_body();

    if !res.headers().contains_key(header::CACHE_CONTROL) {
        res.headers_mut().insert(header::CACHE_CONTROL, HeaderValue::from_static(cache_policy::for_route(&path)));
    }

    let storable = method == Method::GET && res.status() == StatusCode::OK && res.response().extensions().get::<PublicCache>().is_some();

    if !storable {
        return Ok(finish(res, &app.page_csp));
    }

    // Kept as bytes: a hit is served with the headers stored on its miss.
    let (req, response) = res.into_parts();
    let status = response.status();
    let headers = response.headers().clone();
    let body = to_bytes(response.into_body()).await.map_err(|_| actix_web::error::ErrorInternalServerError("body"))?;

    app.cache.put(&path, status, headers.clone(), body.clone());

    let mut fresh = HttpResponse::build(status);

    for (name, value) in headers.iter() {
        fresh.append_header((name.clone(), value.clone()));
    }

    fresh.insert_header(("x-route-cache", "MISS"));

    Ok(finish(ServiceResponse::new(req, fresh.body(body)), &app.page_csp))
}

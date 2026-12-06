//! Static files, compiled into the binary by build.rs: hashed assets under `/assets/`
//! (immutable for a year) and `public/` at the root (revalidated by ETag), plus the
//! inline scripts of every page head and the hashes the CSP admits them by.
use std::sync::LazyLock;

use axum::body::Body;
use axum::http::{HeaderMap, Method, StatusCode, header};
use axum::response::Response;
use base64::Engine;
use sha2::{Digest, Sha256};

include!(concat!(env!("OUT_DIR"), "/assets.rs"));

const IMMUTABLE: &str = "public, max-age=31536000, immutable";
const REVALIDATE: &str = "public, max-age=0";

/// The URL of a hashed asset by its logical name ("site.css", "fonts/public-sans.woff2",
/// "images/markus-kreis-480.avif", "scripts/header.js"). Panics on an unknown name:
/// a missing asset is a bug the first render of the page shows.
pub fn url(logical: &str) -> &'static str {
    HASHED.iter().find(|(name, ..)| *name == logical).map(|(_, url, ..)| *url).unwrap_or_else(|| panic!("unknown asset {logical}"))
}

/// The inline scripts of every page head. The page CSP admits inline scripts by hash
/// only; `csp_script_hashes` hashes these exact strings, so render them unchanged.
pub const BOOT_SCRIPT: &str = include_str!("../../assets/inline/boot.js");
pub const FONT_SCRIPT: &str = include_str!("../../assets/inline/load-fonts.js");

/// Chromium fetches a same-origin page when its link is hovered or pressed, with no
/// script on the page; other browsers simply navigate. Never the back office or the API.
pub static SPECULATION_RULES: LazyLock<String> = LazyLock::new(|| {
    let rules: serde_json::Value =
        serde_json::from_str(include_str!("../../assets/inline/speculation-rules.json")).expect("speculation rules");

    serde_json::to_string(&rules).unwrap()
});

fn sha256_source(code: &str) -> String {
    format!("'sha256-{}'", base64::engine::general_purpose::STANDARD.encode(Sha256::digest(code.as_bytes())))
}

/// `'sha256-…'` sources of the inline scripts, for the page CSP.
pub static CSP_SCRIPT_HASHES: LazyLock<Vec<String>> =
    LazyLock::new(|| [BOOT_SCRIPT, FONT_SCRIPT, SPECULATION_RULES.as_str()].into_iter().map(sha256_source).collect());

fn not_modified(headers: &HeaderMap, etag: &str) -> bool {
    headers
        .get(header::IF_NONE_MATCH)
        .and_then(|v| v.to_str().ok())
        .is_some_and(|v| v.split(',').any(|t| t.trim().trim_start_matches("W/") == etag))
}

fn respond(method: &Method, headers: &HeaderMap, bytes: &'static [u8], mime: &str, etag: String, cache: &str) -> Response {
    let status = if not_modified(headers, &etag) { StatusCode::NOT_MODIFIED } else { StatusCode::OK };
    let builder = Response::builder()
        .status(status)
        .header(header::CACHE_CONTROL, cache)
        .header(header::ETAG, etag)
        .header(header::CONTENT_TYPE, mime);

    if status == StatusCode::NOT_MODIFIED {
        return builder.body(Body::empty()).unwrap();
    }

    let builder = builder.header(header::CONTENT_LENGTH, bytes.len());

    builder.body(if method == Method::HEAD { Body::empty() } else { Body::from(bytes) }).unwrap()
}

/// The static file at `path`, if there is one (GET and HEAD only).
pub fn serve(method: &Method, path: &str, headers: &HeaderMap) -> Option<Response> {
    if method != Method::GET && method != Method::HEAD {
        return None;
    }

    if let Some((_, url, bytes, mime)) = HASHED.iter().find(|(_, url, ..)| *url == path) {
        let hash = url.rsplit('.').nth(1).unwrap_or(url);

        return Some(respond(method, headers, bytes, mime, format!("\"{hash}\""), IMMUTABLE));
    }

    PUBLIC
        .iter()
        .find(|(url, ..)| *url == path)
        .map(|(_, bytes, mime, etag)| respond(method, headers, bytes, mime, etag.to_string(), REVALIDATE))
}

/// The bytes of a hashed asset by logical name (the mail fonts read theirs elsewhere).
pub fn bytes(logical: &str) -> Option<&'static [u8]> {
    HASHED.iter().find(|(name, ..)| *name == logical).map(|(_, _, bytes, _)| *bytes)
}

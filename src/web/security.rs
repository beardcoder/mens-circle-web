//! The headers every response carries, and the page CSP. The page policy (script
//! hashes, allowed hosts) goes on every HTML page; a second policy forbids framing,
//! plugins and a foreign `<base>`, on every response. A browser enforces both.
use actix_web::http::header::{self, HeaderMap, HeaderName, HeaderValue};

use super::assets::CSP_SCRIPT_HASHES;
use crate::config::Config;

pub const ATLAS: &str = "https://atlas.bayern.de";
const BASE_CSP: &str = "frame-ancestors 'none'; object-src 'none'; base-uri 'self'";

/// The policy of every HTML page: scripts from the site, the map and analytics, the
/// head's inline scripts by hash; styles keep `'unsafe-inline'` (the BayernAtlas
/// component renders `<style>` into its shadow root).
pub fn page_policy(config: &Config) -> String {
    let umami = config.umami_origin().map(|o| format!(" {o}")).unwrap_or_default();

    format!(
        "default-src 'self'; img-src 'self' data:; font-src 'self'; connect-src 'self'{umami}; frame-src {ATLAS}; object-src 'none'; \
         base-uri 'self'; form-action 'self'; script-src 'self' {ATLAS}{umami} {}; style-src 'self' 'unsafe-inline'",
        CSP_SCRIPT_HASHES.join(" ")
    )
}

/// Adds the security headers a response has not set itself.
pub fn apply(headers: &mut HeaderMap, page_csp: &str) {
    let is_html = headers.get(header::CONTENT_TYPE).and_then(|v| v.to_str().ok()).is_some_and(|v| v.starts_with("text/html"));

    if is_html && !headers.contains_key(header::CONTENT_SECURITY_POLICY) {
        headers.append(header::CONTENT_SECURITY_POLICY, HeaderValue::from_str(page_csp).expect("ascii policy"));
    }

    headers.append(header::CONTENT_SECURITY_POLICY, HeaderValue::from_static(BASE_CSP));

    let defaults: [(HeaderName, &str); 4] = [
        (header::X_CONTENT_TYPE_OPTIONS, "nosniff"),
        (header::X_FRAME_OPTIONS, "DENY"),
        (header::REFERRER_POLICY, "strict-origin-when-cross-origin"),
        (HeaderName::from_static("permissions-policy"), "camera=(), microphone=(), geolocation=(), payment=(), usb=()"),
    ];

    for (name, value) in defaults {
        if !headers.contains_key(&name) {
            headers.insert(name, HeaderValue::from_static(value));
        }
    }
}

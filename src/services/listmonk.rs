//! The newsletter sign-up: listmonk keeps the list, its double opt-in and the campaigns.
use serde_json::{Value, json};
use sha2::{Digest, Sha256};

use crate::app::App;

/// An address as logs may show it: a short hash that matches across lines, never the address.
pub fn log_id(email: &str) -> String {
    let digest = hex::encode(Sha256::digest(email.trim().to_lowercase().as_bytes()));

    format!("subscriber#{}", &digest[..10])
}

/// A request path without its query (the subscriber lookup carries the address there).
fn log_path(path: &str) -> &str {
    path.split('?').next().unwrap_or(path)
}

struct ListmonkResponse {
    ok: bool,
    status: u16,
}

/// One call to listmonk's API; None when it could not be reached (the client's timeout is 15 s).
async fn request(app: &App, method: reqwest::Method, path: &str, body: Option<&Value>) -> Option<ListmonkResponse> {
    let config = &app.config;
    let mut req = app
        .http
        .request(method, format!("{}{path}", config.listmonk_url))
        .header("Content-Type", "application/json")
        .header("Authorization", format!("token {}:{}", config.listmonk_api_user, config.listmonk_api_token));

    if let Some(body) = body {
        req = req.body(body.to_string());
    }

    match req.send().await {
        Ok(res) => Some(ListmonkResponse { ok: res.status().is_success(), status: res.status().as_u16() }),
        Err(err) => {
            tracing::error!("[listmonk] request failed {} {err}", log_path(path));
            None
        }
    }
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum SubscribeStatus {
    Subscribed,
    Exists,
    Error,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub struct SubscribeResult {
    pub ok: bool,
    pub status: SubscribeStatus,
}

const FAILED: SubscribeResult = SubscribeResult { ok: false, status: SubscribeStatus::Error };

/// listmonk insists on a name, so an unnamed subscriber is stored under its address.
fn display_name<'a>(name: &'a str, email: &'a str) -> &'a str {
    let name = name.trim();

    if name.is_empty() { email } else { name }
}

/// Creates an enabled subscriber on the configured lists, unconfirmed: listmonk sends
/// the double opt-in. It answers 409 when the address exists.
pub async fn subscribe_to_newsletter(app: &App, email: &str, name: &str) -> SubscribeResult {
    let config = &app.config;

    if !config.listmonk_configured() {
        tracing::error!("[listmonk] not configured: set LISTMONK_URL / API_USER / API_TOKEN / LIST_IDS");

        return FAILED;
    }

    let body = json!({
        "email": email,
        "name": display_name(name, email),
        "status": "enabled",
        "lists": config.listmonk_list_ids,
        "preconfirm_subscriptions": false,
    });
    let Some(res) = request(app, reqwest::Method::POST, "/api/subscribers", Some(&body)).await else {
        return FAILED;
    };

    if res.ok {
        return SubscribeResult { ok: true, status: SubscribeStatus::Subscribed };
    }

    if res.status == 409 {
        return SubscribeResult { ok: true, status: SubscribeStatus::Exists };
    }

    tracing::error!("[listmonk] subscribe rejected {} {}", log_id(email), res.status);

    FAILED
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn log_ids_hide_the_address_and_match_across_spellings() {
        let id = log_id("Jonas@Example.org ");

        assert_eq!(id, log_id("jonas@example.org"));
        assert_eq!(id, "subscriber#6556340ae8");
        assert!(!id.contains("jonas"));
        assert_eq!(log_path("/api/subscribers?query=a@b.de"), "/api/subscribers");
        assert_eq!(display_name("  ", "a@b.de"), "a@b.de");
        assert_eq!(display_name(" Jonas ", "a@b.de"), "Jonas");
    }
}

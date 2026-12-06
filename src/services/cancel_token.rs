//! The signed link in every participant mail that lets them cancel their own
//! registration: an HMAC token (token.rs), bound to one registration and a purpose,
//! valid until the end of the event's day.
use chrono::{NaiveDate, Utc};
use serde_json::{Map, Value};

use super::token::{sign_token, verify_token};
use crate::config::Config;
use crate::shared::time::{add_days, event_day};

const PURPOSE: &str = "cancel";
/// Grace after the event day ends (Berlin is at most two hours ahead of UTC).
const GRACE_MS: i64 = 2 * 3_600_000;

/// The link's expiry: the end of the event's calendar day.
fn expires_at(event_date: &str) -> i64 {
    let day = event_day(event_date);

    NaiveDate::parse_from_str(&add_days(&day, 1), "%Y-%m-%d")
        .ok()
        .and_then(|d| d.and_hms_opt(0, 0, 0))
        .map(|d| d.and_utc().timestamp_millis() + GRACE_MS)
        .unwrap_or(0)
}

/// A token for one registration, or None when it would be expired or no secret is set.
pub fn create_cancel_token(config: &Config, registration_id: &str, event_date: &str) -> Option<String> {
    let exp = expires_at(event_date);

    if exp <= Utc::now().timestamp_millis() {
        return None;
    }

    let mut data = Map::new();

    data.insert("p".into(), PURPOSE.into());
    data.insert("r".into(), registration_id.into());

    sign_token(&config.cancel_link_secret, data, exp)
}

/// The registration id a valid, unexpired cancel token names.
pub fn read_cancel_token(config: &Config, token: &str) -> Option<String> {
    let data = verify_token(&config.cancel_link_secret, token, Utc::now().timestamp_millis())?;

    match (data.get("p"), data.get("r")) {
        (Some(Value::String(p)), Some(Value::String(r))) if p == PURPOSE => Some(r.clone()),
        _ => None,
    }
}

/// The absolute URL of the cancel page for one registration, or "" when no link can be signed.
pub fn cancel_url_for(config: &Config, registration_id: &str, event_date: &str) -> String {
    create_cancel_token(config, registration_id, event_date)
        .map(|t| {
            format!(
                "{}/anmeldung/absagen?token={}",
                config.app_url,
                percent_encoding::utf8_percent_encode(&t, crate::services::URI_COMPONENT)
            )
        })
        .unwrap_or_default()
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn links_name_their_registration_until_the_day_is_over() {
        let mut config = Config::for_tests();

        config.cancel_link_secret = "x".repeat(32);

        let url = cancel_url_for(&config, "reg-1", "2099-01-01");
        let token = url.split("token=").nth(1).unwrap();

        assert!(url.starts_with("https://mens-circle.de/anmeldung/absagen?token="));
        assert_eq!(read_cancel_token(&config, token).as_deref(), Some("reg-1"));
        assert_eq!(cancel_url_for(&config, "reg-1", "2000-01-01"), "");

        config.cancel_link_secret.clear();
        assert_eq!(cancel_url_for(&config, "reg-1", "2099-01-01"), "");
    }
}

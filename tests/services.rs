//! The configuration (config.test.ts, retention-policy.test.ts), the rate limit
//! (ratelimit.test.ts) and the back office's sign-in (session.test.ts).
use std::collections::HashMap;
use std::time::Duration;

use mens_circle::config::{Config, TrustedProxy};
use mens_circle::services::ratelimit::RateLimiter;
use mens_circle::services::session::{admin_configured, password_matches, sign_in, sign_out, signed_in};
use mens_circle::shared::retention::DEFAULT_RETENTION_DAYS;
use mens_circle::store::Store;

fn env(pairs: &[(&str, &str)]) -> HashMap<String, String> {
    pairs.iter().map(|(k, v)| (k.to_string(), v.to_string())).collect()
}

/* ── config.test.ts ─────────────────────────────────────────────────────── */

// Config::from_env is pure: no process, no .env, nothing read in the test.
#[test]
fn an_empty_environment_gives_safe_defaults() {
    let config = Config::from_env(&HashMap::new());

    assert_eq!(config.cancel_link_secret, "");
    assert_eq!(config.trusted_proxy, TrustedProxy::None);
    assert_eq!(config.retention_days, 30);
    assert!(config.listmonk_list_ids.is_empty());
    assert_eq!(config.app_url, "https://mens-circle.de");
}

#[test]
fn values_are_trimmed_and_checked() {
    let config = Config::from_env(&env(&[
        ("APP_URL", "https://example.invalid///"),
        ("LISTMONK_LIST_IDS", "3, 9,abc-uuid"),
        ("RETENTION_DAYS", "90"),
        ("TRUSTED_PROXY", "cloudflare"),
    ]));

    assert_eq!(config.app_url, "https://example.invalid");
    assert_eq!(config.listmonk_list_ids, vec![3, 9]);
    assert_eq!(config.retention_days, 30);
    assert_eq!(config.trusted_proxy, TrustedProxy::Cloudflare);
    assert_eq!(Config::from_env(&env(&[("RETENTION_DAYS", "14")])).retention_days, 14);
}

/* ── retention-policy.test.ts ───────────────────────────────────────────── */

// TODO(datenschutz): the TypeScript test also read /datenschutz and checked that it
// prints `DEFAULT_RETENTION_DAYS` ("{DAYS} Tage nach dem Termin", no hard-coded
// number) and the newsletter promise. That page now lives in src/views/; port those
// checks once it exists.

#[test]
fn retention_days_can_shorten_the_period_but_never_extend_it_beyond_the_policy() {
    let days = |raw: &str| Config::from_env(&env(&[("RETENTION_DAYS", raw)])).retention_days;

    assert_eq!(DEFAULT_RETENTION_DAYS, 30);
    assert_eq!(days(""), DEFAULT_RETENTION_DAYS);
    assert_eq!(days("7"), 7);
    assert_eq!(days(&(DEFAULT_RETENTION_DAYS + 1).to_string()), DEFAULT_RETENTION_DAYS);
    assert_eq!(days("3650"), DEFAULT_RETENTION_DAYS);
    assert_eq!(days("nonsense"), DEFAULT_RETENTION_DAYS);
}

/* ── ratelimit.test.ts ──────────────────────────────────────────────────── */

#[test]
fn the_limit_holds_for_one_address() {
    let limiter = RateLimiter::default();
    let allowed: Vec<bool> = (0..5).map(|_| limiter.allow("test", "192.0.2.10", 3, Duration::from_secs(3600))).collect();

    assert_eq!(allowed, [true, true, true, false, false]);
}

#[test]
fn only_the_literal_cloudflare_trusts_a_header() {
    let trust = |raw: &str| Config::from_env(&env(&[("TRUSTED_PROXY", raw)])).trusted_proxy;

    assert_eq!(trust("cloudflare"), TrustedProxy::Cloudflare);

    for value in ["", "none", "Cloudflare", "true", "x-forwarded-for"] {
        assert_eq!(trust(value), TrustedProxy::None, "{value:?}");
    }
}

/* ── session.test.ts ────────────────────────────────────────────────────── */

fn with_password(password: &str) -> Config {
    let mut config = Config::for_tests();

    config.admin_password = password.into();
    config
}

#[test]
fn without_a_password_of_12_characters_nobody_signs_in() {
    assert!(!admin_configured(&with_password("")));
    assert!(!password_matches(&with_password(""), ""));
    assert!(!password_matches(&with_password("short"), "short"));
}

#[test]
fn the_password_is_accepted_as_plain_text_or_as_a_hash() {
    let plain = with_password("a-long-test-password");

    assert!(password_matches(&plain, "a-long-test-password"));
    assert!(!password_matches(&plain, "a-long-test-passwore"));

    let hashed = with_password(&bcrypt::hash("hashed-test-password", 4).unwrap());

    assert!(password_matches(&hashed, "hashed-test-password"));
    assert!(!password_matches(&hashed, "a-long-test-password"));
}

#[test]
fn a_session_lives_in_its_cookie_until_sign_out_a_foreign_token_is_nothing() {
    let config = with_password("a-long-test-password");
    let store = Store::memory();

    assert!(!signed_in(&config, &store, None));

    let token = sign_in(&store).unwrap();

    assert!(signed_in(&config, &store, Some(&token)));
    assert!(!signed_in(&config, &store, Some("not-a-session")));

    sign_out(&store, Some(&token));

    assert!(!signed_in(&config, &store, Some(&token)));
}

#[test]
fn a_hashed_password_signs_in() {
    use mens_circle::services::session::{hash_password, password_matches};

    let mut config = mens_circle::config::Config::for_tests();

    config.admin_password = hash_password("lang-genug-und-geheim").unwrap();

    assert!(config.admin_password.starts_with("$argon2id$"));
    assert!(password_matches(&config, "lang-genug-und-geheim"));
    assert!(!password_matches(&config, "lang-genug-und-falsch"));
}

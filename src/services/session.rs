//! The back office's sign-in: one password (`ADMIN_PASSWORD`, plain or an argon2 /
//! bcrypt hash) and a session cookie. The cookie holds a random token; the database
//! keeps only its hash, so a copy of the database signs nobody in.
use chrono::{Duration, Utc};
use sha2::{Digest, Sha256};
use subtle::ConstantTimeEq;

use crate::config::Config;
use crate::shared::time::iso;
use crate::store::Store;

pub const COOKIE: &str = "mk_session";
const DAYS: i64 = 30;
const MIN_LENGTH: usize = 12;

fn sha256(value: &str) -> [u8; 32] {
    Sha256::digest(value.as_bytes()).into()
}

fn token_hash(token: &str) -> String {
    hex::encode(sha256(token))
}

/// Signing in needs a password of at least 12 characters; there is no default.
pub fn admin_configured(config: &Config) -> bool {
    config.admin_password.chars().count() >= MIN_LENGTH
}

pub fn password_matches(config: &Config, candidate: &str) -> bool {
    if !admin_configured(config) || candidate.is_empty() {
        return false;
    }

    let stored = &config.admin_password;

    if stored.starts_with("$argon2") {
        use argon2::{Argon2, PasswordHash, PasswordVerifier};

        return PasswordHash::new(stored).map(|h| Argon2::default().verify_password(candidate.as_bytes(), &h).is_ok()).unwrap_or(false);
    }

    if stored.starts_with("$2") {
        return bcrypt::verify(candidate, stored).unwrap_or(false);
    }

    // Compared as digests: equal length, constant time.
    sha256(candidate).ct_eq(&sha256(stored)).into()
}

/// An argon2id hash of a password for `ADMIN_PASSWORD` (`mens-circle hash-password`),
/// in the same PHC form `Bun.password.hash` wrote, so either kind verifies.
pub fn hash_password(password: &str) -> Option<String> {
    use argon2::{Argon2, PasswordHasher};

    Argon2::default().hash_password(password.as_bytes()).ok().map(|hash| hash.to_string())
}

/// A new session: the token for the cookie, its hash stored with its expiry.
pub fn sign_in(store: &Store) -> crate::store::Result<String> {
    let token = format!("{}{}", uuid::Uuid::new_v4(), uuid::Uuid::new_v4());

    store.insert_session(&token_hash(&token), &iso(Utc::now() + Duration::days(DAYS)))?;

    Ok(token)
}

/// The `Set-Cookie` value for a new session.
pub fn session_cookie(token: &str, secure: bool) -> String {
    format!("{COOKIE}={token}; Max-Age={}; Path=/admin; HttpOnly; SameSite=Lax{}", DAYS * 86_400, if secure { "; Secure" } else { "" })
}

/// The `Set-Cookie` value that removes the session cookie.
pub fn clear_cookie() -> String {
    format!("{COOKIE}=deleted; Expires=Thu, 01 Jan 1970 00:00:00 GMT; Max-Age=0; Path=/admin")
}

/// The session token in a `Cookie` header.
pub fn token_from_cookies(cookie_header: &str) -> Option<String> {
    cookie_header.split(';').filter_map(|part| part.trim().split_once('=')).find(|(k, _)| *k == COOKIE).map(|(_, v)| v.to_string())
}

pub fn signed_in(config: &Config, store: &Store, token: Option<&str>) -> bool {
    match token {
        Some(t) if !t.is_empty() && admin_configured(config) => store.session_exists(&token_hash(t)).unwrap_or(false),
        _ => false,
    }
}

pub fn sign_out(store: &Store, token: Option<&str>) {
    if let Some(t) = token {
        let _ = store.delete_session(&token_hash(t));
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn passwords_and_sessions() {
        let mut config = Config::for_tests();
        let store = Store::memory();

        config.admin_password = "short".into();
        assert!(!password_matches(&config, "short"), "too short to sign in");

        config.admin_password = "a-long-enough-password".into();
        assert!(password_matches(&config, "a-long-enough-password"));
        assert!(!password_matches(&config, "wrong"));

        config.admin_password = bcrypt::hash("hashed-password!", 4).unwrap();
        assert!(password_matches(&config, "hashed-password!"));

        let token = sign_in(&store).unwrap();

        assert!(signed_in(&config, &store, Some(&token)));
        assert!(!signed_in(&config, &store, Some("other")));
        assert_eq!(token_from_cookies(&format!("a=b; {COOKIE}={token}")).as_deref(), Some(token.as_str()));
        sign_out(&store, Some(&token));
        assert!(!signed_in(&config, &store, Some(&token)));
        assert!(session_cookie(&token, true).contains("HttpOnly; SameSite=Lax; Secure"));
    }
}

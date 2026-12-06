//! HMAC-signed tokens (`<base64url JSON>.<base64url HMAC>`), as the cancel links use them.
use base64::Engine;
use base64::engine::general_purpose::URL_SAFE_NO_PAD;
use hmac::{Hmac, KeyInit, Mac};
use serde_json::{Map, Value};
use sha2::Sha256;

type HmacSha256 = Hmac<Sha256>;

/// Signing needs a secret of ≥ 32 characters; without one nothing is signed or trusted.
pub fn secret_configured(secret: &str) -> bool {
    secret.chars().count() >= 32
}

fn mac(secret: &str) -> HmacSha256 {
    HmacSha256::new_from_slice(secret.as_bytes()).expect("any key length")
}

/// A token carrying `data`, expiring at `exp_ms` (milliseconds since the epoch).
pub fn sign_token(secret: &str, mut data: Map<String, Value>, exp_ms: i64) -> Option<String> {
    if !secret_configured(secret) {
        return None;
    }

    data.insert("exp".into(), exp_ms.into());

    let payload = URL_SAFE_NO_PAD.encode(serde_json::to_vec(&Value::Object(data)).ok()?);
    let mut m = mac(secret);

    m.update(payload.as_bytes());

    Some(format!("{payload}.{}", URL_SAFE_NO_PAD.encode(m.finalize().into_bytes())))
}

/// The token's data if the signature holds (compared in constant time) and it has not expired.
pub fn verify_token(secret: &str, token: &str, now_ms: i64) -> Option<Map<String, Value>> {
    if !secret_configured(secret) {
        return None;
    }

    let (payload, sig) = token.split_once('.')?;

    if payload.is_empty() || sig.is_empty() {
        return None;
    }

    let sig = URL_SAFE_NO_PAD.decode(sig.trim_end_matches('=')).ok()?;
    let mut m = mac(secret);

    m.update(payload.as_bytes());
    m.verify_slice(&sig).ok()?;

    let data: Value = serde_json::from_slice(&URL_SAFE_NO_PAD.decode(payload.trim_end_matches('=')).ok()?).ok()?;
    let Value::Object(map) = data else { return None };

    (map.get("exp")?.as_f64()? > now_ms as f64).then_some(map)
}

#[cfg(test)]
mod tests {
    use super::*;

    const SECRET: &str = "a-secret-of-at-least-thirty-two-characters";

    #[test]
    fn round_trip_and_refusals() {
        let mut data = Map::new();

        data.insert("r".into(), "abc".into());

        let token = sign_token(SECRET, data, 2_000).unwrap();

        assert_eq!(verify_token(SECRET, &token, 1_000).unwrap()["r"], "abc");
        assert!(verify_token(SECRET, &token, 3_000).is_none(), "expired");
        assert!(verify_token("another-secret-of-thirty-two-characters!", &token, 1_000).is_none());
        assert!(verify_token(SECRET, "forged.token", 1_000).is_none());
        assert!(sign_token("short", Map::new(), 2_000).is_none());
    }
}

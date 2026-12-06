//! In-process fixed-window rate limiting (one more reason for a single replica).
use std::collections::HashMap;
use std::net::SocketAddr;
use std::sync::Mutex;
use std::time::{Duration, Instant};

use axum::http::HeaderMap;

use crate::config::TrustedProxy;

struct Bucket {
    count: u32,
    reset_at: Instant,
}

/// Sweep at most this often. Never affects the limit: an unswept expired bucket
/// is still treated as expired.
const SWEEP_INTERVAL: Duration = Duration::from_secs(60);

pub struct RateLimiter {
    inner: Mutex<(HashMap<String, Bucket>, Instant)>,
}

impl Default for RateLimiter {
    fn default() -> Self {
        RateLimiter { inner: Mutex::new((HashMap::new(), Instant::now())) }
    }
}

impl RateLimiter {
    /// True while `ip` has made fewer than `max` requests under `key` in the window.
    pub fn allow(&self, key: &str, ip: &str, max: u32, window: Duration) -> bool {
        self.allow_at(key, ip, max, window, Instant::now())
    }

    pub fn allow_at(&self, key: &str, ip: &str, max: u32, window: Duration, now: Instant) -> bool {
        let mut guard = self.inner.lock().unwrap_or_else(|e| e.into_inner());
        let (buckets, next_sweep) = &mut *guard;

        if now >= *next_sweep {
            buckets.retain(|_, b| b.reset_at >= now);
            *next_sweep = now + SWEEP_INTERVAL;
        }

        let id = format!("{key}:{ip}");

        match buckets.get_mut(&id) {
            Some(b) if b.reset_at >= now => {
                if b.count >= max {
                    return false;
                }

                b.count += 1;
                true
            }
            _ => {
                buckets.insert(id, Bucket { count: 1, reset_at: now + window });
                true
            }
        }
    }
}

/// The address a rate-limit bucket is keyed by.
pub fn client_ip(headers: &HeaderMap, peer: Option<SocketAddr>, trust: TrustedProxy) -> String {
    if trust == TrustedProxy::Cloudflare {
        if let Some(cf) = headers.get("cf-connecting-ip").and_then(|v| v.to_str().ok()).map(str::trim).filter(|s| !s.is_empty()) {
            return cf.to_string();
        }
    }

    peer.map(|p| p.ip().to_string()).unwrap_or_else(|| "unknown".into())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn limits_per_key_and_address() {
        let limiter = RateLimiter::default();
        let now = Instant::now();
        let hour = Duration::from_secs(3600);

        assert!(limiter.allow_at("k", "1", 2, hour, now));
        assert!(limiter.allow_at("k", "1", 2, hour, now));
        assert!(!limiter.allow_at("k", "1", 2, hour, now));
        assert!(limiter.allow_at("k", "2", 2, hour, now));
        assert!(limiter.allow_at("other", "1", 2, hour, now));
        assert!(limiter.allow_at("k", "1", 2, hour, now + hour + Duration::from_secs(1)));
    }

    #[test]
    fn trusts_cloudflare_only_when_told() {
        let mut headers = HeaderMap::new();

        headers.insert("cf-connecting-ip", "9.9.9.9".parse().unwrap());
        headers.insert("x-forwarded-for", "6.6.6.6".parse().unwrap());

        let peer: SocketAddr = "1.2.3.4:5".parse().unwrap();

        assert_eq!(client_ip(&headers, Some(peer), TrustedProxy::Cloudflare), "9.9.9.9");
        assert_eq!(client_ip(&headers, Some(peer), TrustedProxy::None), "1.2.3.4");
        assert_eq!(client_ip(&HeaderMap::new(), None, TrustedProxy::None), "unknown");
    }
}

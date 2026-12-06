//! The configuration an environment describes. Pure: tests pass their own variables;
//! the app reads the process environment once at start.
use std::collections::HashMap;

use crate::shared::retention::DEFAULT_RETENTION_DAYS;

/// Who sits in front of the app and may name the visitor's address. `Cloudflare`:
/// trust `CF-Connecting-IP`, which Cloudflare sets and overwrites (only true while the
/// origin is reachable through Cloudflare alone). `None`: the socket's peer address.
/// `X-Forwarded-For` is never read: its first entry is whatever the client sent.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum TrustedProxy {
    Cloudflare,
    None,
}

#[derive(Debug, Clone)]
pub struct Config {
    /// The public origin, "https://mens-circle.de", without a trailing slash.
    pub app_url: String,
    /// Who hears of every new registration.
    pub mail_admin_address: String,
    pub contact_email: String,
    /// The SQLite file; read at start, so one build runs anywhere.
    pub database_path: String,
    /// The back office's one password: plain text of at least 12 characters, or an
    /// argon2 / bcrypt hash (PHC string starting with `$`). No fallback.
    pub admin_password: String,
    pub smtp_host: String,
    pub smtp_port: u16,
    pub smtp_user: String,
    pub smtp_pass: String,
    pub smtp_from: String,
    /// Days after an event until its registrations are deleted; at most what /datenschutz names.
    pub retention_days: i64,
    pub trusted_proxy: TrustedProxy,
    /// Signs the cancel links. No fallback, never a literal default: this repo is public.
    pub cancel_link_secret: String,
    pub listmonk_url: String,
    pub listmonk_api_user: String,
    pub listmonk_api_token: String,
    pub listmonk_list_ids: Vec<i64>,
    /// Analytics loads only when both are given.
    pub umami_id: String,
    pub umami_endpoint: String,
    pub host: String,
    pub port: u16,
}

fn parse_int_list(raw: &str) -> Vec<i64> {
    raw.split(',')
        .map(str::trim)
        .filter(|t| !t.is_empty())
        .filter_map(|t| match t.parse::<i64>() {
            Ok(n) if n.to_string() == t => Some(n),
            _ => {
                tracing::warn!("[config] ignoring non-numeric listmonk list id {t:?}; expected the numeric ID, not a UUID");
                None
            }
        })
        .collect()
}

impl Config {
    pub fn from_env(source: &HashMap<String, String>) -> Self {
        let env = |key: &str, fallback: &str| -> String {
            source.get(key).filter(|v| !v.is_empty()).cloned().unwrap_or_else(|| fallback.to_string())
        };
        let int = |key: &str, fallback: i64| -> i64 { env(key, "").parse::<i64>().ok().filter(|n| *n != 0).unwrap_or(fallback) };
        let site = env("PUBLIC_SITE_URL", "https://mens-circle.de");

        Config {
            app_url: env("APP_URL", &site).trim_end_matches('/').to_string(),
            mail_admin_address: env("MAIL_ADMIN_ADDRESS", "hallo@mens-circle.de"),
            contact_email: env("MAIL_CONTACT_ADDRESS", "hallo@mens-circle.de"),
            database_path: env("DATABASE_PATH", "./data/mens-circle.db"),
            admin_password: env("ADMIN_PASSWORD", ""),
            smtp_host: env("EMAIL_SMTP_HOST", ""),
            smtp_port: int("EMAIL_SMTP_PORT", 587) as u16,
            smtp_user: env("EMAIL_SMTP_USER", ""),
            smtp_pass: env("EMAIL_SMTP_PASS", ""),
            smtp_from: env("EMAIL_SMTP_FROM", "Männerkreis Niederbayern <hallo@mens-circle.de>"),
            retention_days: int("RETENTION_DAYS", DEFAULT_RETENTION_DAYS).clamp(1, DEFAULT_RETENTION_DAYS),
            trusted_proxy: if env("TRUSTED_PROXY", "none") == "cloudflare" { TrustedProxy::Cloudflare } else { TrustedProxy::None },
            cancel_link_secret: env("CANCEL_LINK_SECRET", ""),
            listmonk_url: env("LISTMONK_URL", "").trim_end_matches('/').to_string(),
            listmonk_api_user: env("LISTMONK_API_USER", ""),
            listmonk_api_token: env("LISTMONK_API_TOKEN", ""),
            listmonk_list_ids: parse_int_list(&env("LISTMONK_LIST_IDS", "")),
            umami_id: env("PUBLIC_UMAMI_ID", ""),
            umami_endpoint: env("PUBLIC_UMAMI_ENDPOINT", ""),
            host: env("HOST", "localhost"),
            port: int("PORT", 4321) as u16,
        }
    }

    /// The process environment over a `.env` file in the working directory, if there
    /// is one (for development; the image passes real variables).
    pub fn from_process_env() -> Self {
        let mut env = std::fs::read_to_string(".env").map(|text| parse_dotenv(&text)).unwrap_or_default();

        env.extend(std::env::vars());

        Self::from_env(&env)
    }

    /// A configuration for tests: no SMTP, no listmonk, an in-memory database.
    pub fn for_tests() -> Self {
        let mut env = HashMap::new();

        env.insert("DATABASE_PATH".into(), ":memory:".into());

        Self::from_env(&env)
    }

    pub fn smtp_configured(&self) -> bool {
        !self.smtp_host.is_empty()
    }

    pub fn listmonk_configured(&self) -> bool {
        !self.listmonk_url.is_empty()
            && !self.listmonk_api_user.is_empty()
            && !self.listmonk_api_token.is_empty()
            && !self.listmonk_list_ids.is_empty()
    }

    /// The origin of the analytics endpoint, when analytics is on.
    pub fn umami_origin(&self) -> Option<String> {
        if self.umami_id.is_empty() || self.umami_endpoint.is_empty() {
            return None;
        }

        url::Url::parse(&self.umami_endpoint).ok().map(|u| u.origin().ascii_serialization())
    }
}

/// `KEY=value` lines; `#` comments and blank lines skipped, one pair of surrounding
/// quotes removed. No interpolation.
pub fn parse_dotenv(text: &str) -> HashMap<String, String> {
    text.lines()
        .map(str::trim)
        .filter(|line| !line.is_empty() && !line.starts_with('#'))
        .filter_map(|line| line.split_once('='))
        .map(|(key, value)| {
            let value = value.trim();
            let unquoted = [('\'', '\''), ('"', '"')]
                .iter()
                .find_map(|(open, close)| value.strip_prefix(*open).and_then(|v| v.strip_suffix(*close)))
                .unwrap_or(value);

            (key.trim().trim_start_matches("export ").to_string(), unquoted.to_string())
        })
        .collect()
}

#[cfg(test)]
mod tests {
    use super::*;

    fn env(pairs: &[(&str, &str)]) -> HashMap<String, String> {
        pairs.iter().map(|(k, v)| (k.to_string(), v.to_string())).collect()
    }

    #[test]
    fn reads_a_dotenv_file() {
        let env = parse_dotenv("# c\nA=1\nB='x y'\n\nexport C=\"q\"\nEMAIL_SMTP_FROM=Kreis <a@b.de>\n");

        assert_eq!(env["A"], "1");
        assert_eq!(env["B"], "x y");
        assert_eq!(env["C"], "q");
        assert_eq!(env["EMAIL_SMTP_FROM"], "Kreis <a@b.de>");
    }

    #[test]
    fn defaults_and_parsing() {
        let c = Config::from_env(&env(&[
            ("APP_URL", "https://example.org///"),
            ("LISTMONK_LIST_IDS", "1, 2,uuid-x,3"),
            ("RETENTION_DAYS", "900"),
        ]));

        assert_eq!(c.app_url, "https://example.org");
        assert_eq!(c.listmonk_list_ids, vec![1, 2, 3]);
        assert_eq!(c.retention_days, DEFAULT_RETENTION_DAYS);
        assert_eq!(c.smtp_port, 587);
        assert_eq!(c.trusted_proxy, TrustedProxy::None);
        assert!(!c.listmonk_configured());
        assert_eq!(Config::from_env(&env(&[("PUBLIC_SITE_URL", "https://a.de/")])).app_url, "https://a.de");
        assert_eq!(Config::from_env(&env(&[("RETENTION_DAYS", "-5")])).retention_days, 1);
    }
}

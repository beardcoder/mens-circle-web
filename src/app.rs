//! Everything a request handler, a task or a test needs, built once: the configuration,
//! the database, the mailer, the rate limiter and the route cache.
use std::sync::Arc;

use crate::config::Config;
use crate::services::mailer::Mailer;
use crate::services::ratelimit::RateLimiter;
use crate::store::Store;
use crate::web::route_cache::RouteCache;

pub struct App {
    pub config: Config,
    pub store: Store,
    pub mailer: Mailer,
    pub limiter: RateLimiter,
    pub cache: RouteCache,
    pub http: reqwest::Client,
    /// The CSP of every HTML page (web/security.rs).
    pub page_csp: String,
}

pub type AppState = Arc<App>;

impl App {
    pub fn new(config: Config, store: Store, mailer: Mailer) -> AppState {
        let http = reqwest::Client::builder().timeout(std::time::Duration::from_secs(15)).build().expect("http client");

        let page_csp = crate::web::security::page_policy(&config);

        Arc::new(App { config, store, mailer, limiter: RateLimiter::default(), cache: RouteCache::default(), http, page_csp })
    }

    /// The production app: the process environment, the database file, SMTP if configured.
    pub fn from_env() -> AppState {
        let config = Config::from_process_env();
        let store = Store::new(config.database_path.clone());
        let mailer = Mailer::from_config(&config);

        Self::new(config, store, mailer)
    }

    /// A test app: in-memory database, a collecting mailer.
    pub fn for_tests(config: Config) -> (AppState, Arc<std::sync::Mutex<Vec<crate::services::mailer::Message>>>) {
        let (mailer, inbox) = Mailer::collecting();

        (Self::new(config, Store::memory(), mailer), inbox)
    }
}

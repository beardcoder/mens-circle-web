//! The route cache of public pages and JSON: rendered responses kept in memory, keyed
//! by path (query ignored), at most 64 entries, five minutes each. A page opts in by
//! marking its response `PublicCache` only after complete reads; every write that
//! changes what the public pages show purges it (`App::cache.purge()`), so the
//! lifetime only bounds what changes with the clock (an evening passing).
use std::collections::HashMap;
use std::sync::Mutex;
use std::time::{Duration, Instant};

use actix_web::http::StatusCode;
use actix_web::http::header::HeaderMap;
use bytes::Bytes;

pub const MAX_AGE: Duration = Duration::from_secs(300);
const MAX_ENTRIES: usize = 64;

/// The marker a handler puts on a response the route cache may keep.
#[derive(Debug, Clone, Copy)]
pub struct PublicCache;

#[derive(Clone)]
pub struct Entry {
    pub status: StatusCode,
    pub headers: HeaderMap,
    pub body: Bytes,
    stored: Instant,
}

#[derive(Default)]
pub struct RouteCache {
    entries: Mutex<HashMap<String, Entry>>,
}

impl RouteCache {
    pub fn get(&self, path: &str) -> Option<Entry> {
        let entries = self.entries.lock().unwrap_or_else(|e| e.into_inner());

        entries.get(path).filter(|e| e.stored.elapsed() < MAX_AGE).cloned()
    }

    pub fn put(&self, path: &str, status: StatusCode, headers: HeaderMap, body: Bytes) {
        let mut entries = self.entries.lock().unwrap_or_else(|e| e.into_inner());

        if entries.len() >= MAX_ENTRIES && !entries.contains_key(path) {
            entries.retain(|_, e| e.stored.elapsed() < MAX_AGE);

            if entries.len() >= MAX_ENTRIES
                && let Some(oldest) = entries.iter().min_by_key(|(_, e)| e.stored).map(|(k, _)| k.clone())
            {
                entries.remove(&oldest);
            }
        }

        entries.insert(path.to_string(), Entry { status, headers, body, stored: Instant::now() });
    }

    /// Forgets every stored page: called after every write the public pages show.
    pub fn purge(&self) {
        self.entries.lock().unwrap_or_else(|e| e.into_inner()).clear();
    }

    pub fn len(&self) -> usize {
        self.entries.lock().unwrap_or_else(|e| e.into_inner()).len()
    }

    pub fn is_empty(&self) -> bool {
        self.len() == 0
    }
}

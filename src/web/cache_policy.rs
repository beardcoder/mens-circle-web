//! The cache policy of rendered responses, applied by the middleware unless a route
//! sets its own. Static files keep theirs (assets.rs): hashed assets immutable, the
//! rest revalidated by ETag.

/// The back office, the signed cancel links and the form endpoints: never stored anywhere.
const PRIVATE: [&str; 3] = ["/admin", "/anmeldung", "/_actions"];

/// Public HTML and JSON may be stored, but are revalidated before reuse.
pub const REVALIDATE: &str = "public, max-age=0, must-revalidate";
pub const PRIVATE_NO_STORE: &str = "private, no-store";

fn under(path: &str, prefix: &str) -> bool {
    path == prefix || path.strip_prefix(prefix).is_some_and(|rest| rest.starts_with('/'))
}

pub fn for_route(path: &str) -> &'static str {
    if PRIVATE.iter().any(|p| under(path, p)) { PRIVATE_NO_STORE } else { REVALIDATE }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn private_routes() {
        for path in ["/admin", "/admin/termine", "/anmeldung/absagen", "/_actions/register"] {
            assert_eq!(for_route(path), PRIVATE_NO_STORE, "{path}");
        }

        for path in ["/", "/event", "/event/x", "/administration", "/api/public/events/x"] {
            assert_eq!(for_route(path), REVALIDATE, "{path}");
        }
    }
}

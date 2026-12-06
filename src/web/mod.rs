//! The HTTP side: the middleware every request passes, static files, the route
//! cache and the shared responses. Routes are not wired yet.
pub mod assets;
pub mod cache_policy;
pub mod middleware;
pub mod respond;
pub mod route_cache;
pub mod security;

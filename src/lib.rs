//! The website of the Männerkreis: one Rust process serves the public pages, the
//! forms, the back office under `/admin` and the static files, on one SQLite file.
pub mod config;
pub mod db;
pub mod shared;
pub mod store;

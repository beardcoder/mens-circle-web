//! The website of the Männerkreis: one Rust process serves the public pages, the
//! forms, the back office under `/admin` and the static files, on one SQLite file.
pub mod app;
pub mod config;
pub mod db;
pub mod mail;
pub mod services;
pub mod shared;
pub mod store;
pub mod views;
pub mod web;

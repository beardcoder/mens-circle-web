//! Server-only logic: sign-in, signed links, rate limits, registrations, mails,
//! the newsletter, the flyer and the scheduled passes. Views never import this.
use percent_encoding::{AsciiSet, NON_ALPHANUMERIC};

pub mod admin;
pub mod admin_event;
pub mod cancel_token;
pub mod content;
pub mod flyer;
pub mod listmonk;
pub mod mailer;
pub mod ratelimit;
pub mod registration;
pub mod reminder_window;
pub mod scheduler;
pub mod session;
pub mod tasks;
pub mod token;

/// What `encodeURIComponent` leaves alone.
pub const URI_COMPONENT: &AsciiSet =
    &NON_ALPHANUMERIC.remove(b'-').remove(b'_').remove(b'.').remove(b'!').remove(b'~').remove(b'*').remove(b'\'').remove(b'(').remove(b')');

pub fn encode_uri_component(s: &str) -> String {
    percent_encoding::utf8_percent_encode(s, URI_COMPONENT).to_string()
}

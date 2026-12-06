//! The shapes stored data takes: the event as pages, mails and the back office read it
//! (the `events` row plus the seats its registrations hold), registrations with the
//! person behind them, people, voices and messages. Dates stay the site's Berlin day
//! and `HH:MM` (time.rs).
use chrono::Utc;
use serde::Serialize;

use super::time::{event_day, is_past};

/// The `events` columns the site reads.
#[derive(Debug, Clone, Default)]
pub struct EventRow {
    pub id: String,
    pub title: String,
    pub slug: String,
    pub description: String,
    pub event_date: String,
    pub start_time: String,
    pub end_time: String,
    pub location: String,
    pub location_details: String,
    pub street: String,
    pub postal_code: String,
    pub city: String,
    pub latitude: Option<f64>,
    pub longitude: Option<f64>,
    pub max_participants: i64,
    pub cost_basis: String,
    pub is_published: bool,
    pub updated_at: String,
    pub seats_taken: i64,
}

/// The event as the server holds it. Public pages show only what the public DTO
/// carries; `is_published`, `seats_taken` and `updated_at` stay on the server.
#[derive(Debug, Clone, Serialize)]
pub struct Event {
    pub id: String,
    pub title: String,
    pub slug: String,
    pub description: String,
    pub event_date: String,
    pub start_time: String,
    pub end_time: String,
    pub location: String,
    pub location_details: String,
    pub street: String,
    pub postal_code: String,
    pub city: String,
    pub latitude: Option<f64>,
    pub longitude: Option<f64>,
    pub max_participants: i64,
    pub cost_basis: String,
    pub image_url: Option<String>,
    pub available_spots: i64,
    pub is_full: bool,
    pub is_past: bool,
    #[serde(skip)]
    pub is_published: bool,
    #[serde(skip)]
    pub seats_taken: i64,
    #[serde(skip)]
    pub updated_at: String,
}

impl Event {
    pub fn from_row(row: EventRow) -> Self {
        let day = event_day(&row.event_date);
        let max = row.max_participants.max(0);
        let available = (max - row.seats_taken).max(0);

        Event {
            id: row.id,
            title: row.title.trim().into(),
            slug: row.slug,
            description: row.description.trim().into(),
            is_past: is_past(&day, Utc::now()),
            event_date: day,
            start_time: row.start_time,
            end_time: row.end_time,
            location: row.location.trim().into(),
            location_details: row.location_details.trim().into(),
            street: row.street.trim().into(),
            postal_code: row.postal_code.trim().into(),
            city: row.city.trim().into(),
            latitude: row.latitude,
            longitude: row.longitude,
            max_participants: max,
            cost_basis: row.cost_basis.trim().into(),
            image_url: None,
            available_spots: available,
            is_full: available <= 0,
            is_published: row.is_published,
            seats_taken: row.seats_taken,
            updated_at: row.updated_at,
        }
    }
}

/// Statuses that hold a seat; `attended` and `waitlist` only exist in rows of the first database.
pub const SEAT_STATUSES: [&str; 2] = ["registered", "attended"];

/// Whether a registration still holds its seat.
pub fn holds_a_seat(status: &str) -> bool {
    SEAT_STATUSES.contains(&status)
}

#[derive(Debug, Clone, Default, PartialEq, Eq)]
pub struct Person {
    pub first_name: String,
    pub last_name: String,
    pub email: String,
    pub phone: String,
}

/// A registration with the person behind it.
#[derive(Debug, Clone, Default)]
pub struct Registration {
    pub id: String,
    pub event_id: String,
    pub participant_id: String,
    pub status: String,
    pub first_name: String,
    pub last_name: String,
    pub email: String,
    pub phone: String,
    pub note: String,
    pub registered_at: Option<String>,
    pub cancelled_at: Option<String>,
    pub confirmation_sent_at: Option<String>,
    pub reminder_sent_at: Option<String>,
    pub created_at: String,
}

impl Registration {
    pub fn person(&self) -> Person {
        Person {
            first_name: self.first_name.clone(),
            last_name: self.last_name.clone(),
            email: self.email.clone(),
            phone: self.phone.clone(),
        }
    }
}

#[derive(Debug, Clone, Default)]
pub struct Participant {
    pub id: String,
    pub first_name: String,
    pub last_name: String,
    pub email: String,
    pub phone: String,
    pub created_at: String,
    /// Evenings with a seat, among those still stored.
    pub evenings: i64,
    /// The day of the latest evening with a seat.
    pub last_day: Option<String>,
}

/// A voice as the back office lists it.
#[derive(Debug, Clone, Default)]
pub struct TestimonialRecord {
    pub id: String,
    pub quote: String,
    pub author_name: String,
    pub role: String,
    pub is_published: bool,
    pub published_at: Option<String>,
    pub created_at: String,
}

/// A published voice as the public pages show it.
#[derive(Debug, Clone, Serialize, PartialEq, Eq)]
pub struct Testimonial {
    pub quote: String,
    pub author: Option<String>,
    pub role: Option<String>,
}

#[derive(Debug, Clone, Default)]
pub struct EventMessage {
    pub id: String,
    pub subject: String,
    pub body: String,
    pub recipients: i64,
    pub failed: i64,
    pub sent_at: String,
}

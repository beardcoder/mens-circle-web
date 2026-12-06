//! What the public pages read: published events with their free seats and the
//! published voices. A failed read is `Unavailable`, never "no date planned".
use chrono::Utc;

use crate::shared::event_status::{DateStatus, Fee, NextEventStatus, SummaryView, date_status, event_view, split_fee};
use crate::shared::records::{Event, Testimonial};
use crate::shared::time::today_berlin;
use crate::store::{EventFilter, Store};

/// Every upcoming published event, soonest first; None when they cannot be read.
pub fn upcoming_events(store: &Store, limit: i64) -> Option<Vec<Event>> {
    store
        .list_events(&EventFilter { from: Some(today_berlin(Utc::now())), published: Some(true), limit: Some(limit), ..Default::default() })
        .map_err(|err| tracing::error!("[content] upcoming events failed {err}"))
        .ok()
}

pub enum EventState {
    Ok(Box<Event>),
    NotFound,
    Unavailable,
}

/// One published event by slug.
pub fn event_state(store: &Store, slug: &str) -> EventState {
    match store.event_by_slug(slug) {
        Ok(Some(e)) if e.is_published => EventState::Ok(Box::new(e)),
        Ok(_) => EventState::NotFound,
        Err(err) => {
            tracing::error!("[content] event failed {err}");
            EventState::Unavailable
        }
    }
}

/// Every published event, newest first (the sitemap); None when they cannot be read.
pub fn published_events(store: &Store) -> Option<Vec<Event>> {
    store
        .list_events(&EventFilter { published: Some(true), newest_first: true, limit: Some(1000), ..Default::default() })
        .map_err(|err| tracing::error!("[content] events failed {err}"))
        .ok()
}

/// Published voices in curated order; None when they cannot be read.
pub fn public_testimonials(store: &Store) -> Option<Vec<Testimonial>> {
    store.published_testimonials(200).map_err(|err| tracing::error!("[content] testimonials failed {err}")).ok()
}

/// Only fields already displayed publicly; never addresses or participant data.
#[derive(Debug, Clone)]
pub struct PublicEvent {
    pub id: String,
    pub slug: String,
    pub view: SummaryView,
    pub available_spots: i64,
    pub max_participants: i64,
    pub is_past: bool,
}

pub fn public_event(event: &Event) -> PublicEvent {
    PublicEvent {
        id: event.id.clone(),
        slug: event.slug.clone(),
        view: event_view(event, "Nächster Termin", true),
        available_spots: event.available_spots,
        max_participants: event.max_participants,
        is_past: event.is_past,
    }
}

#[derive(Debug, Clone)]
pub struct PublicEvents {
    /// `Scheduled` or `None`.
    pub status: NextEventStatus,
    pub events: Vec<PublicEvent>,
    pub next: DateStatus,
    pub fee: Fee,
}

/// Upcoming dates for home and /event; None when they cannot be read, never "no date".
pub fn read_public_events(store: &Store) -> Option<PublicEvents> {
    let events = upcoming_events(store, 12)?;
    let status = if events.is_empty() { NextEventStatus::None } else { NextEventStatus::Scheduled };

    Some(PublicEvents {
        status,
        fee: split_fee(events.first().map(|e| e.cost_basis.as_str()).unwrap_or("")),
        next: date_status(status, events.first()),
        events: events.iter().map(public_event).collect(),
    })
}

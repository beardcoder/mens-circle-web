//! The next-date state and the one view every event summary renders; `Unavailable`
//! must never read as "no date planned".
use std::sync::LazyLock;

use regex::Regex;

use super::event_meta::event_place;
use super::records::Event;
use super::seats::Seats;
use super::time::{event_day, format_date_long, format_time_range};

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum NextEventStatus {
    Scheduled,
    None,
    Unavailable,
}

/// The upcoming event reduced to the strings the pages show.
#[derive(Debug, Clone)]
pub struct NextEventSummary {
    pub slug: String,
    /// ISO day for `<time>`.
    pub day: String,
    /// "Donnerstag, 18. September 2026"
    pub date_label: String,
    /// "19:00–21:30 Uhr", or empty when no time is set.
    pub time_range: String,
    /// City, then venue name, then the site's own locality.
    pub place: String,
    pub cost_basis: String,
    pub is_full: bool,
    pub available_spots: i64,
    pub max_participants: i64,
}

pub fn summarize_next_event(event: &Event) -> NextEventSummary {
    NextEventSummary {
        slug: event.slug.clone(),
        day: event_day(&event.event_date),
        date_label: format_date_long(&event.event_date),
        time_range: format_time_range(&event.start_time, &event.end_time),
        place: event_place(event),
        cost_basis: event.cost_basis.trim().into(),
        is_full: event.is_full,
        available_spots: event.available_spots,
        max_participants: event.max_participants,
    }
}

#[derive(Debug, Clone)]
pub struct DateStatus {
    pub status: NextEventStatus,
    pub next: Option<NextEventSummary>,
}

pub fn date_status(status: NextEventStatus, event: Option<&Event>) -> DateStatus {
    let next = if status == NextEventStatus::Scheduled { event.map(summarize_next_event) } else { None };

    DateStatus { status, next }
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct Fee {
    pub main: String,
    pub note: String,
}

static BRACKETED: LazyLock<Regex> = LazyLock::new(|| Regex::new(r"^(.+?)\s*\((.+)\)\s*$").unwrap());
static PARTED: LazyLock<Regex> = LazyLock::new(|| Regex::new(r"^(.{4,28}?)\s*[,;–]\s+(.+)$").unwrap());

/// A fee as a short main value and a note: "Auf Spendenbasis (Empfehlung 15–25 €)"
/// becomes "Auf Spendenbasis" and "Empfehlung 15–25 €". Without a fee: the circle's standing rule.
pub fn split_fee(cost_basis: &str) -> Fee {
    let fee = cost_basis.trim();

    if fee.is_empty() {
        return Fee { main: "Spendenbasis".into(), note: "Du gibst, was für dich machbar ist".into() };
    }

    for re in [&*BRACKETED, &*PARTED] {
        if let Some(c) = re.captures(fee) {
            return Fee { main: c[1].trim().into(), note: c[2].trim().into() };
        }
    }

    Fee { main: fee.into(), note: String::new() }
}

/// The facts of a dated summary, as data: components choose labels and layout.
#[derive(Debug, Clone)]
pub struct SummaryFacts {
    /// "19:00–21:30 Uhr", or "Abends" when no time is set.
    pub time: String,
    pub place: String,
    /// The fee's main value (`split_fee`).
    pub fee: String,
    /// "5 von 12 Plätzen frei", "Ausgebucht" or "Hat stattgefunden".
    pub seats: String,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum SummaryState {
    Open,
    Full,
    Past,
}

impl SummaryState {
    pub fn as_str(self) -> &'static str {
        match self {
            SummaryState::Open => "open",
            SummaryState::Full => "full",
            SummaryState::Past => "past",
        }
    }
}

#[derive(Debug, Clone)]
pub struct Action {
    pub label: String,
    pub href: String,
}

/// Everything an event summary shows, in every state.
#[derive(Debug, Clone)]
pub struct SummaryView {
    pub state: SummaryState,
    /// The label above the date: "Nächster Termin", "Termin", …
    pub kicker: String,
    /// Two fixed lines: the weekday and the date ("Freitag," / "16. Oktober 2026").
    pub title: (String, String),
    /// ISO day for `<time>`.
    pub datetime: String,
    pub facts: SummaryFacts,
    /// The circle's seats; None once the evening is past.
    pub seats: Option<Seats>,
    /// The situational action; None where the page already offers it.
    pub action: Option<Action>,
}

/// "Freitag, 16. Oktober 2026" → ("Freitag,", "16. Oktober 2026").
fn date_lines(label: &str) -> (String, String) {
    match label.split_once(", ") {
        Some((weekday, rest)) => (format!("{weekday},"), rest.to_string()),
        None => (label.to_string(), String::new()),
    }
}

fn date_facts(next: &NextEventSummary, seats: Option<String>) -> SummaryFacts {
    SummaryFacts {
        time: if next.time_range.is_empty() { "Abends".into() } else { next.time_range.clone() },
        place: next.place.clone(),
        fee: split_fee(&next.cost_basis).main,
        seats: seats.unwrap_or_else(|| {
            if next.is_full {
                "Ausgebucht".into()
            } else {
                format!("{} von {} Plätzen frei", next.available_spots, next.max_participants)
            }
        }),
    }
}

/// The summary of one event, as listed on /event or opening its own page.
pub fn event_view(event: &Event, kicker: &str, with_action: bool) -> SummaryView {
    let next = summarize_next_event(event);
    let state = if event.is_past {
        SummaryState::Past
    } else if event.is_full {
        SummaryState::Full
    } else {
        SummaryState::Open
    };

    SummaryView {
        state,
        kicker: if state == SummaryState::Full { format!("{kicker} · ausgebucht") } else { kicker.to_string() },
        title: date_lines(&next.date_label),
        datetime: next.day.clone(),
        facts: date_facts(&next, event.is_past.then(|| "Hat stattgefunden".to_string())),
        seats: (!event.is_past).then(|| Seats {
            total: next.max_participants,
            free: if event.is_full { 0 } else { next.available_spots.max(0) },
        }),
        action: (with_action && !event.is_past).then(|| Action {
            label: if event.is_full { "Zum Termin".into() } else { "Zur Anmeldung".into() },
            href: format!("/event/{}", event.slug),
        }),
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn splits_fees() {
        assert_eq!(split_fee("Auf Spendenbasis (Empfehlung 15–25 €)"), Fee { main: "Auf Spendenbasis".into(), note: "Empfehlung 15–25 €".into() });
        assert_eq!(split_fee("20 €, ermäßigt 10 €"), Fee { main: "20 €".into(), note: "ermäßigt 10 €".into() });
        assert_eq!(split_fee("").main, "Spendenbasis");
        assert_eq!(split_fee("Kostenlos").main, "Kostenlos");
    }
}

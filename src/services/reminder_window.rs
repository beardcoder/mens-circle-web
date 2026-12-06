//! When a reminder may go out, in Berlin wall-clock time: the evening before the
//! event (18:00–22:00, "morgen") or, for whoever was not reached then, the morning of
//! the day itself from 10:00 until the start ("heute"). Outside both windows nothing
//! is sent, so nobody gets a mail at night. One reminder per registration: the
//! caller stamps `reminder_sent_at` and never sends again.
use chrono::{DateTime, Utc};

use crate::shared::time::{add_days, berlin_clock, event_day, parse_clock_time};

const EVENING_FROM: u32 = 18 * 60;
const EVENING_UNTIL: u32 = 22 * 60;
const MORNING_FROM: u32 = 10 * 60;

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum ReminderKind {
    Tomorrow,
    Today,
}

/// Which reminder an event on `event_date` is due for at `now`, if any.
pub fn reminder_due(event_date: &str, start_time: &str, now: DateTime<Utc>) -> Option<ReminderKind> {
    let day = event_day(event_date);

    if day.is_empty() {
        return None;
    }

    let clock = berlin_clock(now);

    if clock.day == add_days(&day, -1) {
        return (EVENING_FROM..EVENING_UNTIL).contains(&clock.minutes).then_some(ReminderKind::Tomorrow);
    }

    if clock.day == day {
        let start = parse_clock_time(start_time).unwrap_or(24 * 60);

        return (clock.minutes >= MORNING_FROM && clock.minutes < start).then_some(ReminderKind::Today);
    }

    None
}

/// The calendar days whose events may be due at `now`: today and tomorrow in Berlin
/// (`from` inclusive, `to` exclusive).
pub fn candidate_days(now: DateTime<Utc>) -> (String, String) {
    let today = berlin_clock(now).day;
    let to = add_days(&today, 2);

    (today, to)
}

#[cfg(test)]
mod tests {
    use super::ReminderKind::{Today, Tomorrow};
    use super::*;

    fn at(iso: &str) -> DateTime<Utc> {
        DateTime::parse_from_rfc3339(iso).unwrap().with_timezone(&Utc)
    }

    #[test]
    fn summer_time_the_evening_before_from_18_to_22_berlin() {
        let event = "2026-07-15T00:00:00.000Z";

        assert_eq!(reminder_due(event, "19:00", at("2026-07-13T23:00:00Z")), None); // 01:00 the day before
        assert_eq!(reminder_due(event, "19:00", at("2026-07-14T15:59:00Z")), None); // 17:59
        assert_eq!(reminder_due(event, "19:00", at("2026-07-14T16:00:00Z")), Some(Tomorrow)); // 18:00
        assert_eq!(reminder_due(event, "19:00", at("2026-07-14T16:15:00Z")), Some(Tomorrow));
        assert_eq!(reminder_due(event, "19:00", at("2026-07-14T19:59:00Z")), Some(Tomorrow)); // 21:59
        assert_eq!(reminder_due(event, "19:00", at("2026-07-14T20:00:00Z")), None); // 22:00
    }

    #[test]
    fn winter_time_the_same_wall_clock_hours_one_utc_hour_later() {
        let event = "2026-12-10";

        assert_eq!(reminder_due(event, "19:00", at("2026-12-09T16:00:00Z")), None); // 17:00
        assert_eq!(reminder_due(event, "19:00", at("2026-12-09T16:59:00Z")), None); // 17:59
        assert_eq!(reminder_due(event, "19:00", at("2026-12-09T17:00:00Z")), Some(Tomorrow)); // 18:00
        assert_eq!(reminder_due(event, "19:00", at("2026-12-09T23:30:00Z")), None); // 00:30 on the day
    }

    #[test]
    fn the_day_itself_from_10_until_the_start_never_at_night() {
        let event = "2026-07-15T00:00:00.000Z";

        assert_eq!(reminder_due(event, "19:00", at("2026-07-14T23:15:00Z")), None); // 01:15
        assert_eq!(reminder_due(event, "19:00", at("2026-07-15T07:59:00Z")), None); // 09:59
        assert_eq!(reminder_due(event, "19:00", at("2026-07-15T08:00:00Z")), Some(Today)); // 10:00
        assert_eq!(reminder_due(event, "19:00", at("2026-07-15T16:59:00Z")), Some(Today)); // 18:59
        assert_eq!(reminder_due(event, "19:00", at("2026-07-15T17:00:00Z")), None); // 19:00, started
        assert_eq!(reminder_due(event, "", at("2026-07-15T20:00:00Z")), Some(Today)); // no start time: until midnight
        assert_eq!(reminder_due(event, "19:00", at("2026-07-16T08:00:00Z")), None); // the day after
    }

    #[test]
    fn the_evening_the_clocks_change_still_means_18_berlin() {
        // Summer time ends on 2026-10-25 at 03:00; that evening is UTC+1.
        assert_eq!(reminder_due("2026-10-26", "19:00", at("2026-10-25T16:59:00Z")), None);
        assert_eq!(reminder_due("2026-10-26", "19:00", at("2026-10-25T17:00:00Z")), Some(Tomorrow));
        // Summer time begins on 2026-03-29; that evening is UTC+2.
        assert_eq!(reminder_due("2026-03-30", "19:00", at("2026-03-29T15:59:00Z")), None);
        assert_eq!(reminder_due("2026-03-30", "19:00", at("2026-03-29T16:00:00Z")), Some(Tomorrow));
    }

    #[test]
    fn candidate_days_are_berlin_days_not_utc_days() {
        // 23:30 UTC on the 14th is already the 15th in Berlin.
        assert_eq!(candidate_days(at("2026-07-14T23:30:00Z")), ("2026-07-15".into(), "2026-07-17".into()));
    }
}

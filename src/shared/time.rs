//! The one time model. Events happen in Europe/Berlin: `event_date` is a calendar day
//! ("2026-11-12"), `start_time` and `end_time` are wall-clock times ("19:00"). Every
//! label, comparison and timestamp derives from these helpers; nothing reads the UTC
//! fields of an event date.
use chrono::{DateTime, Datelike, Duration, FixedOffset, NaiveDate, NaiveTime, Offset, TimeZone, Timelike, Utc};
use chrono_tz::Europe::Berlin;

/// The day and time a clock on the wall in Berlin shows.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct BerlinClock {
    /// The calendar day, "2026-11-06".
    pub day: String,
    /// Minutes since local midnight.
    pub minutes: u32,
}

pub fn berlin_clock(now: DateTime<Utc>) -> BerlinClock {
    let local = now.with_timezone(&Berlin);

    BerlinClock { day: local.format("%Y-%m-%d").to_string(), minutes: local.hour() * 60 + local.minute() }
}

/// Today in Berlin, "2026-11-06".
pub fn today_berlin(now: DateTime<Utc>) -> String {
    berlin_clock(now).day
}

fn parse_day(day: &str) -> Option<NaiveDate> {
    NaiveDate::parse_from_str(day, "%Y-%m-%d").ok()
}

/// "2026-11-06" plus `n` calendar days.
pub fn add_days(day: &str, n: i64) -> String {
    parse_day(&event_day(day)).map(|d| (d + Duration::days(n)).format("%Y-%m-%d").to_string()).unwrap_or_default()
}

/// "19:30" as minutes since midnight, or None for anything else.
pub fn parse_clock_time(value: &str) -> Option<u32> {
    let b = value.as_bytes();

    if b.len() != 5 || b[2] != b':' || !b.iter().enumerate().all(|(i, c)| i == 2 || c.is_ascii_digit()) {
        return None;
    }

    let hours: u32 = value[..2].parse().ok()?;
    let minutes: u32 = value[3..].parse().ok()?;

    (hours < 24 && minutes < 60).then_some(hours * 60 + minutes)
}

/// The calendar day of a stored event date ("2026-11-12"; older rows "2026-11-12T00:00:00.000Z").
pub fn event_day(value: &str) -> String {
    let b = value.as_bytes();
    let ok = b.len() >= 10
        && b[4] == b'-'
        && b[7] == b'-'
        && b[..10].iter().enumerate().all(|(i, c)| i == 4 || i == 7 || c.is_ascii_digit());

    if ok { value[..10].to_string() } else { String::new() }
}

const WEEKDAYS: [&str; 7] = ["Montag", "Dienstag", "Mittwoch", "Donnerstag", "Freitag", "Samstag", "Sonntag"];
const MONTHS: [&str; 12] =
    ["Januar", "Februar", "März", "April", "Mai", "Juni", "Juli", "August", "September", "Oktober", "November", "Dezember"];
const MONTHS_SHORT: [&str; 12] =
    ["Jan.", "Feb.", "März", "Apr.", "Mai", "Juni", "Juli", "Aug.", "Sept.", "Okt.", "Nov.", "Dez."];

fn date_of(day: &str) -> Option<NaiveDate> {
    parse_day(&event_day(day))
}

/// "Donnerstag, 18. September 2026".
pub fn format_date_long(day: &str) -> String {
    date_of(day)
        .map(|d| {
            format!(
                "{}, {}. {} {}",
                WEEKDAYS[d.weekday().num_days_from_monday() as usize],
                d.day(),
                MONTHS[d.month0() as usize],
                d.year()
            )
        })
        .unwrap_or_default()
}

/// "18. September 2026".
pub fn format_day_month_year(day: &str) -> String {
    date_of(day).map(|d| format!("{}. {} {}", d.day(), MONTHS[d.month0() as usize], d.year())).unwrap_or_default()
}

/// "18.09.2026".
pub fn format_date_short(day: &str) -> String {
    date_of(day).map(|d| d.format("%d.%m.%Y").to_string()).unwrap_or_default()
}

/// The date's seal: "18" and "Sept.".
pub fn day_seal(day: &str) -> (String, String) {
    date_of(day)
        .map(|d| (format!("{:02}", d.day()), MONTHS_SHORT[d.month0() as usize].to_string()))
        .unwrap_or_default()
}

/// "19:00–21:30 Uhr", "19:00 Uhr", or "" without a start: the one spelling, on pages and in mails.
pub fn format_time_range(start: &str, end: &str) -> String {
    if start.is_empty() {
        return String::new();
    }

    if end.is_empty() { format!("{start} Uhr") } else { format!("{start}–{end} Uhr") }
}

/// A Berlin wall-clock time on a calendar day, as an instant.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct ZonedTime {
    pub instant: DateTime<Utc>,
    /// "2026-09-18T19:00:00+02:00", for structured data.
    pub iso: String,
    /// "20260918T190000", Berlin wall clock for calendar files.
    pub wall: String,
}

pub fn zoned_time(day: &str, time: &str) -> Option<ZonedTime> {
    let d = date_of(day)?;
    let minutes = parse_clock_time(time)?;
    let naive = d.and_time(NaiveTime::from_hms_opt(minutes / 60, minutes % 60, 0)?);
    // A wall time skipped by the change to summer time takes the offset before it.
    let local = Berlin.from_local_datetime(&naive).earliest().or_else(|| {
        let offset: FixedOffset = Berlin.offset_from_utc_datetime(&naive).fix();

        offset.from_local_datetime(&naive).single().map(|t| t.with_timezone(&Berlin))
    })?;
    let offset = local.offset().fix().local_minus_utc() / 60;
    let sign = if offset < 0 { '-' } else { '+' };

    Some(ZonedTime {
        instant: local.with_timezone(&Utc),
        iso: format!("{}T{}:00{}{:02}:{:02}", event_day(day), time, sign, offset.abs() / 60, offset.abs() % 60),
        wall: format!("{}T{}00", event_day(day).replace('-', ""), time.replace(':', "")),
    })
}

/// An event's start; without a start time, its day's midnight in Berlin.
pub fn event_start(event_date: &str, start_time: &str) -> Option<DateTime<Utc>> {
    zoned_time(event_date, start_time).or_else(|| zoned_time(event_date, "00:00")).map(|z| z.instant)
}

/// Past once its calendar day is over in Berlin.
pub fn is_past(event_date: &str, now: DateTime<Utc>) -> bool {
    let day = event_day(event_date);

    !day.is_empty() && day < today_berlin(now)
}

/// A stored instant on Berlin's clock: "12.11.2026, 18:04"; "" for none.
pub fn format_instant(iso: Option<&str>) -> String {
    iso.and_then(|s| DateTime::parse_from_rfc3339(s).ok())
        .map(|d| d.with_timezone(&Berlin).format("%d.%m.%Y, %H:%M").to_string())
        .unwrap_or_default()
}

/// Now as stored: ISO-8601 UTC with milliseconds, like JavaScript's `toISOString`.
pub fn iso(now: DateTime<Utc>) -> String {
    now.format("%Y-%m-%dT%H:%M:%S%.3fZ").to_string()
}

pub fn now_iso() -> String {
    iso(Utc::now())
}

#[cfg(test)]
mod tests {
    use super::*;

    fn at(s: &str) -> DateTime<Utc> {
        DateTime::parse_from_rfc3339(s).unwrap().with_timezone(&Utc)
    }

    #[test]
    fn formats_german_dates() {
        assert_eq!(format_date_long("2026-09-18"), "Freitag, 18. September 2026");
        assert_eq!(format_date_long("2026-11-12T00:00:00.000Z"), "Donnerstag, 12. November 2026");
        assert_eq!(format_day_month_year("2026-03-01"), "1. März 2026");
        assert_eq!(format_date_short("2026-03-01"), "01.03.2026");
        assert_eq!(day_seal("2026-09-08"), ("08".into(), "Sept.".into()));
        assert_eq!(format_date_long("nope"), "");
    }

    #[test]
    fn time_ranges() {
        assert_eq!(format_time_range("19:00", "21:30"), "19:00–21:30 Uhr");
        assert_eq!(format_time_range("19:00", ""), "19:00 Uhr");
        assert_eq!(format_time_range("", "21:30"), "");
    }

    #[test]
    fn zoned_times_follow_berlin_offsets() {
        let summer = zoned_time("2026-09-18", "19:00").unwrap();

        assert_eq!(summer.iso, "2026-09-18T19:00:00+02:00");
        assert_eq!(summer.wall, "20260918T190000");
        assert_eq!(summer.instant, at("2026-09-18T17:00:00Z"));
        assert_eq!(zoned_time("2026-11-12", "19:00").unwrap().iso, "2026-11-12T19:00:00+01:00");
        assert_eq!(zoned_time("2026-03-29", "03:30").unwrap().iso, "2026-03-29T03:30:00+02:00");
        assert!(zoned_time("2026-11-12", "25:00").is_none());
    }

    #[test]
    fn berlin_days() {
        assert_eq!(today_berlin(at("2026-11-05T23:30:00Z")), "2026-11-06");
        assert_eq!(berlin_clock(at("2026-11-05T17:00:00Z")).minutes, 18 * 60);
        assert!(is_past("2026-11-05", at("2026-11-05T23:30:00Z")));
        assert!(!is_past("2026-11-06", at("2026-11-05T23:30:00Z")));
        assert_eq!(add_days("2026-12-31", 1), "2027-01-01");
        assert_eq!(format_instant(Some("2026-11-12T17:04:00.000Z")), "12.11.2026, 18:04");
    }
}

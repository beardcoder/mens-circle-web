//! One evening as a calendar entry: an iCalendar file (RFC 5545 with the RFC 7986
//! additions Apple Calendar reads) and the matching Google Calendar link. Apple's own
//! fields (`X-APPLE-STRUCTURED-LOCATION` for the map and travel time,
//! `X-APPLE-TRAVEL-ADVISORY-BEHAVIOR` for "time to leave") are written the way Apple
//! Calendar exports them; other calendars ignore them.
use chrono::{DateTime, Duration, NaiveDateTime, Utc};

use super::format::full_address;
use super::records::Event;
use super::site::site;
use super::time::zoned_time;

/// What a calendar entry needs; built from an event by `calendar_event_from`.
#[derive(Debug, Clone, PartialEq)]
pub struct CalendarEvent {
    pub id: String,
    pub title: String,
    pub description: String,
    pub event_date: String,
    pub start_time: String,
    pub end_time: String,
    /// The venue's name ("Gemeindehaus").
    pub location: String,
    /// Street, postal code and city, or "".
    pub address: String,
    /// How to find the room, from the admin ("Eingang über den Hof").
    pub location_details: String,
    pub cost_basis: String,
    pub latitude: Option<f64>,
    pub longitude: Option<f64>,
    /// The event page, absolute.
    pub url: String,
    /// ISO timestamp of the last edit; the calendar replaces an older copy by it.
    pub updated_at: Option<String>,
}

/// The event page under `site_url` ("https://mens-circle.de"), as `new URL('/event/<slug>', site)` gave it.
fn event_page(site_url: &str, slug: &str) -> String {
    url::Url::parse(site_url)
        .and_then(|base| base.join(&format!("/event/{slug}")))
        .map(|u| u.to_string())
        .unwrap_or_else(|_| format!("{}/event/{slug}", site_url.trim_end_matches('/')))
}

pub fn calendar_event_from(ev: &Event, site_url: &str) -> CalendarEvent {
    CalendarEvent {
        id: ev.id.clone(),
        title: ev.title.clone(),
        description: ev.description.clone(),
        event_date: ev.event_date.clone(),
        start_time: ev.start_time.clone(),
        end_time: ev.end_time.clone(),
        location: ev.location.clone(),
        address: full_address(&ev.street, &ev.postal_code, &ev.city),
        location_details: ev.location_details.clone(),
        cost_basis: ev.cost_basis.clone(),
        latitude: ev.latitude,
        longitude: ev.longitude,
        url: event_page(site_url, &ev.slug),
        updated_at: Some(ev.updated_at.clone()).filter(|s| !s.is_empty()),
    }
}

/// TEXT escaping (RFC 5545 3.3.11): backslash, semicolon, comma and line breaks.
fn ics_escape(text: &str) -> String {
    text.replace('\\', "\\\\").replace(';', "\\;").replace(',', "\\,").replace("\r\n", "\\n").replace(['\r', '\n'], "\\n")
}

/// A quoted parameter value: no double quotes allowed inside, so they become single ones.
fn param(text: &str) -> String {
    format!("\"{}\"", text.replace('"', "'").replace("\r\n", " ").replace(['\r', '\n'], " "))
}

/// Folds a content line at 75 octets (RFC 5545 3.1): CRLF and one space, never inside
/// a UTF-8 sequence ("ä" is two octets).
fn fold(line: &str) -> String {
    let mut parts: Vec<String> = Vec::new();
    let mut current = String::new();

    for c in line.chars() {
        let limit = if parts.is_empty() { 75 } else { 74 };

        if current.len() + c.len_utf8() > limit {
            parts.push(std::mem::take(&mut current));
        }

        current.push(c);
    }

    parts.push(current);

    parts.join("\r\n ")
}

/// An instant in UTC as "20260918T170000Z".
fn ics_utc(d: DateTime<Utc>) -> String {
    d.format("%Y%m%dT%H%M%SZ").to_string()
}

/// A Berlin wall-clock stamp ("20260918T190000") plus `minutes`, still wall-clock.
fn wall_plus(wall: &str, minutes: i64) -> String {
    NaiveDateTime::parse_from_str(wall, "%Y%m%dT%H%M%S")
        .map(|at| (at + Duration::minutes(minutes)).format("%Y%m%dT%H%M%S").to_string())
        .unwrap_or_default()
}

/// Start and end in Berlin wall-clock time; without an end, 90 minutes; without a start, no entry.
fn event_span(ev: &CalendarEvent) -> Option<(String, String)> {
    let start = zoned_time(&ev.event_date, &ev.start_time)?;
    let end = zoned_time(&ev.event_date, &ev.end_time).filter(|end| end.instant > start.instant);
    let end = end.map(|end| end.wall).unwrap_or_else(|| wall_plus(&start.wall, 90));

    Some((start.wall, end))
}

/// The venue as one line: "Gemeindehaus, Teststraße 1, 94315 Straubing".
fn place(ev: &CalendarEvent) -> String {
    [ev.location.as_str(), ev.address.as_str()].iter().filter(|s| !s.is_empty()).copied().collect::<Vec<_>>().join(", ")
}

/// The notes of the entry: the evening, how to find the room, the fee, the page.
fn notes(ev: &CalendarEvent) -> String {
    let details = ev.location_details.trim();
    let cost = ev.cost_basis.trim();

    [
        ev.description.trim().to_string(),
        if details.is_empty() { String::new() } else { format!("So findest du hin: {details}") },
        if cost.is_empty() { String::new() } else { format!("Beitrag: {cost}") },
        format!("Alle Infos zum Abend: {}", ev.url),
        format!("Fragen: {}", site().contact_email),
    ]
    .into_iter()
    .filter(|s| !s.is_empty())
    .collect::<Vec<_>>()
    .join("\n\n")
}

fn geo(ev: &CalendarEvent) -> Option<(f64, f64)> {
    ev.latitude.zip(ev.longitude)
}

const VTIMEZONE: [&str; 18] = [
    "BEGIN:VTIMEZONE",
    "TZID:Europe/Berlin",
    "X-LIC-LOCATION:Europe/Berlin",
    "BEGIN:DAYLIGHT",
    "TZOFFSETFROM:+0100",
    "TZOFFSETTO:+0200",
    "TZNAME:CEST",
    "DTSTART:19700329T020000",
    "RRULE:FREQ=YEARLY;BYMONTH=3;BYDAY=-1SU",
    "END:DAYLIGHT",
    "BEGIN:STANDARD",
    "TZOFFSETFROM:+0200",
    "TZOFFSETTO:+0100",
    "TZNAME:CET",
    "DTSTART:19701025T030000",
    "RRULE:FREQ=YEARLY;BYMONTH=10;BYDAY=-1SU",
    "END:STANDARD",
    "END:VTIMEZONE",
];

/// Where and how far: the plain location, the coordinates and Apple's map pin.
fn location_lines(ev: &CalendarEvent) -> Vec<String> {
    let place = place(ev);
    let mut lines = if place.is_empty() { Vec::new() } else { vec![format!("LOCATION:{}", ics_escape(&place))] };
    let Some((lat, lon)) = geo(ev) else {
        return lines;
    };
    let address = if ev.address.is_empty() { &place } else { &ev.address };
    let title = [&ev.location, &ev.address].into_iter().find(|s| !s.is_empty()).cloned().unwrap_or_else(|| site().site_name.clone());

    lines.push(format!("GEO:{lat};{lon}"));
    // Apple Calendar shows a map and computes travel time from this.
    lines.push(format!(
        "X-APPLE-STRUCTURED-LOCATION;VALUE=URI;X-ADDRESS={};X-APPLE-RADIUS=70;X-TITLE={}:geo:{lat},{lon}",
        param(address),
        param(&title)
    ));

    lines
}

/// One reminder the evening before and one an hour before the start.
fn alarms(ev: &CalendarEvent) -> Vec<String> {
    [("-P1D", format!("Morgen: {}", ev.title)), ("-PT1H", format!("In einer Stunde: {}", ev.title))]
        .into_iter()
        .flat_map(|(trigger, text)| {
            [
                "BEGIN:VALARM".to_string(),
                "ACTION:DISPLAY".to_string(),
                format!("TRIGGER:{trigger}"),
                format!("DESCRIPTION:{}", ics_escape(&text)),
                "END:VALARM".to_string(),
            ]
        })
        .collect()
}

/// A stored timestamp as `new Date(...)` read it: ISO 8601, or SQLite's "YYYY-MM-DD HH:MM:SS" (the server runs in UTC).
fn parse_instant(s: &str) -> Option<DateTime<Utc>> {
    DateTime::parse_from_rfc3339(s)
        .map(|d| d.with_timezone(&Utc))
        .ok()
        .or_else(|| NaiveDateTime::parse_from_str(s, "%Y-%m-%d %H:%M:%S").ok().map(|n| n.and_utc()))
}

/// The calendar file, lines folded and ended by CRLF; "" for an event without a start.
pub fn build_ics(ev: &CalendarEvent, now: DateTime<Utc>) -> String {
    let Some((start, end)) = event_span(ev) else {
        return String::new();
    };
    let name = &site().site_name;
    let modified = ev.updated_at.as_deref().and_then(parse_instant);
    let mut lines: Vec<String> = vec![
        "BEGIN:VCALENDAR".into(),
        "VERSION:2.0".into(),
        format!("PRODID:-//{name}//Website//DE"),
        "CALSCALE:GREGORIAN".into(),
        "METHOD:PUBLISH".into(),
        format!("X-WR-CALNAME:{}", ics_escape(name)),
        format!("NAME:{}", ics_escape(name)),
        "X-WR-TIMEZONE:Europe/Berlin".into(),
    ];

    lines.extend(VTIMEZONE.iter().map(|l| l.to_string()));
    lines.push("BEGIN:VEVENT".into());
    lines.push(format!("UID:{}@mens-circle.de", ev.id));
    lines.push(format!("DTSTAMP:{}", ics_utc(now)));

    if let Some(modified) = modified {
        lines.push(format!("LAST-MODIFIED:{}", ics_utc(modified)));
        lines.push(format!("SEQUENCE:{}", modified.timestamp()));
    }

    lines.push(format!("DTSTART;TZID=Europe/Berlin:{start}"));
    lines.push(format!("DTEND;TZID=Europe/Berlin:{end}"));
    lines.push(format!("SUMMARY:{}", ics_escape(&ev.title)));
    lines.push(format!("DESCRIPTION:{}", ics_escape(&notes(ev))));
    lines.extend(location_lines(ev));
    lines.push(format!("URL;VALUE=URI:{}", ev.url));
    lines.push("STATUS:CONFIRMED".into());
    lines.push("TRANSP:OPAQUE".into());
    lines.push("CLASS:PUBLIC".into());
    lines.push(format!("CATEGORIES:{}", ics_escape(name)));
    // RFC 7986: a CSS colour name, close to the site's accent.
    lines.push("COLOR:chocolate".into());

    if geo(ev).is_some() {
        lines.push("X-APPLE-TRAVEL-ADVISORY-BEHAVIOR:AUTOMATIC".into());
    }

    lines.extend(alarms(ev));
    lines.push("END:VEVENT".into());
    lines.push("END:VCALENDAR".into());

    format!("{}\r\n", lines.iter().map(|l| fold(l)).collect::<Vec<_>>().join("\r\n"))
}

/// The same entry as a Google Calendar template link, or "" without a date.
pub fn google_calendar_url(ev: &CalendarEvent) -> String {
    let Some((start, end)) = event_span(ev) else {
        return String::new();
    };
    let query = form_urlencoded::Serializer::new(String::new())
        .append_pair("action", "TEMPLATE")
        .append_pair("text", &ev.title)
        .append_pair("dates", &format!("{start}/{end}"))
        .append_pair("details", &notes(ev))
        .append_pair("location", &place(ev))
        .append_pair("ctz", "Europe/Berlin")
        .finish();

    format!("https://calendar.google.com/calendar/render?{query}")
}

/// The response `GET /api/public/events/<slug>/ics` sends: served `inline` from a
/// real URL, because iOS Safari hands a `text/calendar` response to the Calendar app
/// ("Hinzufügen") but cannot open a `data:` link or honour `download`. It carries
/// the venue's full address, which the event page shows too.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct IcsFile {
    pub body: String,
    /// "maennerkreis-<slug>.ics".
    pub filename: String,
}

impl IcsFile {
    pub const CONTENT_TYPE: &'static str = "text/calendar; charset=utf-8";

    /// The `Content-Disposition` header value: `inline; filename="maennerkreis-<slug>.ics"`.
    pub fn content_disposition(&self) -> String {
        format!("inline; filename=\"{}\"", self.filename)
    }
}

/// The calendar file of one event, or None when it has no start (the endpoint answers 404, `no-store`).
pub fn event_ics(ev: &Event, site_url: &str, now: DateTime<Utc>) -> Option<IcsFile> {
    let body = build_ics(&calendar_event_from(ev, site_url), now);

    (!body.is_empty()).then(|| IcsFile { body, filename: format!("maennerkreis-{}.ics", ev.slug) })
}

#[cfg(test)]
mod tests {
    use super::*;

    fn ev() -> CalendarEvent {
        CalendarEvent {
            id: "e1".into(),
            title: "Männerkreis".into(),
            description: "Ein Abend im Kreis.\nMit Zeit zum Zuhören; ohne Ratschläge, ohne Druck.".into(),
            event_date: "2026-07-15".into(),
            start_time: "19:00".into(),
            end_time: "21:30".into(),
            location: "Gemeindehaus St. Jakob".into(),
            address: "Pfarrplatz 1, 94315 Straubing".into(),
            location_details: "Eingang über den Hof, erster Stock".into(),
            cost_basis: "Spendenbasis (Empfehlung 15–25 €)".into(),
            latitude: Some(48.8818),
            longitude: Some(12.5734),
            url: "https://mens-circle.de/event/2026-07-15".into(),
            updated_at: Some("2026-07-01T10:00:00.000Z".into()),
        }
    }

    fn now() -> DateTime<Utc> {
        DateTime::parse_from_rfc3339("2026-07-02T08:00:00Z").unwrap().with_timezone(&Utc)
    }

    /// The file with its folded lines joined again (RFC 5545 3.1).
    fn unfolded(ics: &str) -> String {
        ics.replace("\r\n ", "")
    }

    fn with(f: impl FnOnce(&mut CalendarEvent)) -> CalendarEvent {
        let mut e = ev();

        f(&mut e);
        e
    }

    #[test]
    fn times_are_berlin_wall_clock_and_a_missing_or_early_end_means_90_minutes() {
        let ics = build_ics(&ev(), now());

        assert!(ics.contains("DTSTART;TZID=Europe/Berlin:20260715T190000"));
        assert!(ics.contains("DTEND;TZID=Europe/Berlin:20260715T213000"));
        assert!(ics.contains("DTSTAMP:20260702T080000Z"));
        assert!(build_ics(&with(|e| e.end_time = String::new()), now()).contains("DTEND;TZID=Europe/Berlin:20260715T203000"));
        assert!(
            build_ics(
                &with(|e| {
                    e.start_time = "23:00".into();
                    e.end_time = String::new();
                }),
                now()
            )
            .contains("DTEND;TZID=Europe/Berlin:20260716T003000")
        );
        assert!(build_ics(&with(|e| e.end_time = "18:00".into()), now()).contains("DTEND;TZID=Europe/Berlin:20260715T203000"));
        assert_eq!(build_ics(&with(|e| e.start_time = String::new()), now()), "");
    }

    #[test]
    fn the_entry_carries_everything_apple_calendar_shows() {
        let ics = unfolded(&build_ics(&ev(), now()));

        for expected in [
            "SUMMARY:Männerkreis",
            "LOCATION:Gemeindehaus St. Jakob\\, Pfarrplatz 1\\, 94315 Straubing",
            "GEO:48.8818;12.5734",
            "X-APPLE-STRUCTURED-LOCATION;VALUE=URI;X-ADDRESS=\"Pfarrplatz 1, 94315 Straubing\";X-APPLE-RADIUS=70;X-TITLE=\"Gemeindehaus St. Jakob\":geo:48.8818,12.5734",
            "X-APPLE-TRAVEL-ADVISORY-BEHAVIOR:AUTOMATIC",
            "URL;VALUE=URI:https://mens-circle.de/event/2026-07-15",
            "LAST-MODIFIED:20260701T100000Z",
            "SEQUENCE:1782900000",
            "STATUS:CONFIRMED",
            "TRIGGER:-P1D",
            "TRIGGER:-PT1H",
            // The notes: description, the way in, the fee and the page, escaped.
            "DESCRIPTION:Ein Abend im Kreis.\\nMit Zeit zum Zuhören\\; ohne Ratschläge\\, ohne Druck.",
            "So findest du hin: Eingang über den Hof\\, erster Stock",
            "Beitrag: Spendenbasis (Empfehlung 15–25 €)",
            "Alle Infos zum Abend: https://mens-circle.de/event/2026-07-15",
        ] {
            assert!(ics.contains(expected), "missing {expected}");
        }
    }

    #[test]
    fn without_coordinates_there_is_no_map_pin() {
        let ics = build_ics(
            &with(|e| {
                e.latitude = None;
                e.longitude = None;
            }),
            now(),
        );

        assert!(!ics.contains("GEO:"));
        assert!(!ics.contains("X-APPLE-STRUCTURED-LOCATION"));
        assert!(!ics.contains("X-APPLE-TRAVEL-ADVISORY-BEHAVIOR"));
    }

    #[test]
    fn lines_fold_at_75_octets_without_splitting_a_character_and_end_in_crlf() {
        let description = "Grüße aus dem Kreis. ".repeat(20);
        let ics = build_ics(&with(|e| e.description = description.clone()), now());

        for line in ics.split("\r\n") {
            assert!(line.len() <= 75, "{line:?} is {} octets", line.len());
        }

        assert!(ics.ends_with("END:VCALENDAR\r\n"));
        assert!(unfolded(&ics).contains(&format!("DESCRIPTION:{}", description.trim())));
    }

    #[test]
    fn the_event_gives_the_same_entry() {
        let event = Event::from_row(crate::shared::records::EventRow {
            id: "e1".into(),
            title: "Männerkreis".into(),
            slug: "2026-07-15".into(),
            description: "Ein Abend im Kreis.\nMit Zeit zum Zuhören; ohne Ratschläge, ohne Druck.".into(),
            event_date: "2026-07-15".into(),
            start_time: "19:00".into(),
            end_time: "21:30".into(),
            location: "Gemeindehaus St. Jakob".into(),
            location_details: "Eingang über den Hof, erster Stock".into(),
            street: "Pfarrplatz 1".into(),
            postal_code: "94315".into(),
            city: "Straubing".into(),
            cost_basis: "Spendenbasis (Empfehlung 15–25 €)".into(),
            latitude: Some(48.8818),
            longitude: Some(12.5734),
            updated_at: "2026-07-01T10:00:00.000Z".into(),
            ..Default::default()
        });

        assert_eq!(calendar_event_from(&event, "https://mens-circle.de"), ev());
        assert_eq!(calendar_event_from(&event, "https://mens-circle.de/").url, ev().url);

        let file = event_ics(&event, "https://mens-circle.de", now()).unwrap();

        assert_eq!(file.filename, "maennerkreis-2026-07-15.ics");
        assert_eq!(file.content_disposition(), "inline; filename=\"maennerkreis-2026-07-15.ics\"");
        assert_eq!(file.body, build_ics(&ev(), now()));
    }

    #[test]
    fn the_google_link_carries_the_same_time_place_and_notes() {
        let link = url::Url::parse(&google_calendar_url(&ev())).unwrap();
        let get = |k: &str| link.query_pairs().find(|(key, _)| key == k).map(|(_, v)| v.into_owned()).unwrap_or_default();

        assert_eq!(get("dates"), "20260715T190000/20260715T213000");
        assert_eq!(get("ctz"), "Europe/Berlin");
        assert_eq!(get("location"), "Gemeindehaus St. Jakob, Pfarrplatz 1, 94315 Straubing");
        assert!(get("details").contains("So findest du hin"));
    }
}

//! What the back office's pages share: reading and checking their forms, the short
//! notes shown after a write, and the suggestion for the next evening. The pages
//! answer their own POSTs with these and redirect.
use std::collections::{BTreeMap, HashMap};
use std::sync::LazyLock;

use chrono::{Datelike, NaiveDate, Utc};
use regex::Regex;

use crate::shared::records::{Event, Person};
use crate::shared::time::{add_days, parse_clock_time, today_berlin};
use crate::store::{EventFilter, EventInput, Store};

pub type Form = HashMap<String, String>;
pub type Errors = BTreeMap<String, String>;
pub type Values = BTreeMap<String, String>;

/// The note a page shows after a redirect (`?ok=<code>`).
pub fn note_text(code: &str) -> Option<&'static str> {
    Some(match code {
        "created" => "Der Termin ist angelegt.",
        "saved" => "Gespeichert.",
        "published" => "Der Termin ist jetzt öffentlich.",
        "published-voice" => "Die Stimme steht jetzt auf der Website.",
        "unpublished" => "Der Termin ist wieder ein Entwurf und öffentlich nicht mehr zu sehen.",
        "deleted" => "Gelöscht.",
        "seated" => "Der Platz ist vergeben.",
        "seated-mail-failed" => "Der Platz ist vergeben, aber die Bestätigung konnte nicht gesendet werden.",
        "cancelled" => "Abgesagt. Der Platz ist wieder frei.",
        "restored" => "Wieder angemeldet.",
        "resent" => "Die Bestätigung ist noch einmal rausgegangen.",
        "duplicate" => "Diese Adresse ist für den Abend schon angemeldet.",
        "mail-failed" => "Die E-Mail konnte nicht gesendet werden. Sieh im Protokoll des Servers nach.",
        "email-taken" => "Diese E-Mail-Adresse gehört schon zu einer anderen Person.",
        "invalid" => "Bitte prüfe die Angaben.",
        "no-recipients" => "Für diesen Abend ist niemand angemeldet.",
        _ => return None,
    })
}

const ERROR_CODES: [&str; 6] = ["duplicate", "mail-failed", "email-taken", "invalid", "no-recipients", "seated-mail-failed"];

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum Tone {
    Success,
    Error,
}

impl Tone {
    pub fn as_str(self) -> &'static str {
        match self {
            Tone::Success => "success",
            Tone::Error => "error",
        }
    }
}

/// The note a redirect asked for (`?ok=<code>`), for the admin layout.
pub fn note_of(code: Option<&str>) -> Option<(String, Tone)> {
    let code = code?;

    if let Some(n) = code.strip_prefix("sent-").filter(|n| !n.is_empty() && n.bytes().all(|b| b.is_ascii_digit())) {
        let text = if n == "1" {
            "Die Nachricht ist an eine Person rausgegangen.".to_string()
        } else {
            format!("Die Nachricht ist an {n} Personen rausgegangen.")
        };

        return Some((text, Tone::Success));
    }

    note_text(code).map(|t| (t.to_string(), if ERROR_CODES.contains(&code) { Tone::Error } else { Tone::Success }))
}

/// A form field, trimmed and cut to `max` characters (UTF-16 units, as before).
pub fn field(form: &Form, name: &str, max: usize) -> String {
    let value = form.get(name).map(|v| v.trim()).unwrap_or("");
    let mut units = 0;

    value
        .chars()
        .take_while(|c| {
            units += c.len_utf16();
            units <= max
        })
        .collect()
}

const EVENT_FIELDS: [&str; 13] = [
    "title",
    "event_date",
    "start_time",
    "end_time",
    "max_participants",
    "cost_basis",
    "location",
    "street",
    "postal_code",
    "city",
    "location_details",
    "coordinates",
    "description",
];

static COORDINATES: LazyLock<Regex> =
    LazyLock::new(|| Regex::new(r"^(-?\d{1,2}(?:[.,]\d+)?)\s*[,;\s]\s*(-?\d{1,3}(?:[.,]\d+)?)$").unwrap());

/// "48.8817, 12.5731" (latitude, longitude, as map apps copy it).
pub fn parse_coordinates(value: &str) -> Option<(f64, f64)> {
    let c = COORDINATES.captures(value.trim())?;
    let latitude: f64 = c[1].replace(',', ".").parse().ok()?;
    let longitude: f64 = c[2].replace(',', ".").parse().ok()?;

    (latitude.abs() <= 90.0 && longitude.abs() <= 180.0).then_some((latitude, longitude))
}

/// "2099-02-30" has the form of a day and is none.
fn is_calendar_day(value: &str) -> bool {
    value.len() == 10 && NaiveDate::parse_from_str(value, "%Y-%m-%d").is_ok()
}

/// A seat count as typed: a whole number, or None.
fn seats_of(value: &str) -> Option<i64> {
    let n: f64 = value.trim().parse().ok()?;

    (n.fract() == 0.0).then_some(n as i64)
}

fn check_event(values: &Values) -> Errors {
    let mut errors = Errors::new();
    let get = |k: &str| values.get(k).map(String::as_str).unwrap_or("");

    if get("title").is_empty() {
        errors.insert("title".into(), "Der Termin braucht einen Titel.".into());
    }

    if !is_calendar_day(get("event_date")) {
        errors.insert("event_date".into(), "Bitte wähle einen Tag.".into());
    }

    if parse_clock_time(get("start_time")).is_none() {
        errors.insert("start_time".into(), "Bitte gib den Beginn als Uhrzeit an.".into());
    }

    if !get("end_time").is_empty() && parse_clock_time(get("end_time")).is_none() {
        errors.insert("end_time".into(), "Bitte gib das Ende als Uhrzeit an.".into());
    }

    if !seats_of(get("max_participants")).is_some_and(|n| (1..=200).contains(&n)) {
        errors.insert("max_participants".into(), "Zwischen 1 und 200 Plätze.".into());
    }

    if !get("coordinates").is_empty() && parse_coordinates(get("coordinates")).is_none() {
        errors.insert("coordinates".into(), "Zum Beispiel: 48.8817, 12.5731".into());
    }

    errors
}

pub struct EventForm {
    /// The form as typed.
    pub values: Values,
    pub errors: Errors,
    /// The event, when nothing is wrong.
    pub input: Option<EventInput>,
}

/// The event form as typed, what is wrong with it and, when nothing is, the event.
pub fn read_event_form(form: &Form) -> EventForm {
    let mut values: Values =
        EVENT_FIELDS.iter().map(|name| (name.to_string(), field(form, name, if *name == "description" { 5000 } else { 300 }))).collect();

    values.insert("is_published".into(), if form.get("is_published").is_some_and(|v| !v.is_empty()) { "1".into() } else { String::new() });

    let errors = check_event(&values);

    if !errors.is_empty() {
        return EventForm { values, errors, input: None };
    }

    let v = |k: &str| values.get(k).cloned().unwrap_or_default();
    let coordinates = parse_coordinates(&v("coordinates"));
    let input = EventInput {
        title: v("title"),
        description: v("description"),
        event_date: v("event_date"),
        start_time: v("start_time"),
        end_time: v("end_time"),
        location: v("location"),
        location_details: v("location_details"),
        street: v("street"),
        postal_code: v("postal_code"),
        city: v("city"),
        latitude: coordinates.map(|c| c.0),
        longitude: coordinates.map(|c| c.1),
        max_participants: seats_of(&v("max_participants")).unwrap_or(8),
        cost_basis: v("cost_basis"),
        is_published: !v("is_published").is_empty(),
    };

    EventForm { values, errors, input: Some(input) }
}

/// JavaScript's spelling of a number: "12.5", "48", never "48.0".
fn js_number(n: f64) -> String {
    if n.fract() == 0.0 && n.abs() < 1e15 { format!("{}", n as i64) } else { format!("{n}") }
}

/// A stored event as the form shows it.
pub fn event_form_values(event: &Event) -> Values {
    let coordinates = match (event.latitude, event.longitude) {
        (Some(lat), Some(lng)) => format!("{}, {}", js_number(lat), js_number(lng)),
        _ => String::new(),
    };

    [
        ("title", event.title.clone()),
        ("event_date", event.event_date.clone()),
        ("start_time", event.start_time.clone()),
        ("end_time", event.end_time.clone()),
        ("max_participants", event.max_participants.to_string()),
        ("cost_basis", event.cost_basis.clone()),
        ("location", event.location.clone()),
        ("street", event.street.clone()),
        ("postal_code", event.postal_code.clone()),
        ("city", event.city.clone()),
        ("location_details", event.location_details.clone()),
        ("coordinates", coordinates),
        ("description", event.description.clone()),
        ("is_published", if event.is_published { "1".into() } else { String::new() }),
    ]
    .into_iter()
    .map(|(k, v)| (k.to_string(), v))
    .collect()
}

/// The first day after `after` that falls on the weekday of `like`.
fn next_same_weekday(like: &str, after: &str) -> String {
    let weekday = |day: &str| NaiveDate::parse_from_str(day, "%Y-%m-%d").map(|d| d.weekday()).ok();
    let target = weekday(like);
    let mut day = add_days(after, 1);

    for _ in 0..7 {
        if weekday(&day) == target {
            break;
        }

        day = add_days(&day, 1);
    }

    day
}

/// A new evening, filled in from a template (`from`, or the latest evening): same
/// title, hours, place and seats, on the template's weekday about two weeks after the
/// latest evening (or after today, once that is over). A draft until the host publishes it.
pub fn suggest_event(store: &Store, from: Option<&Event>, today: Option<&str>) -> crate::store::Result<Values> {
    let today = today.map(String::from).unwrap_or_else(|| today_berlin(Utc::now()));
    let latest = store.list_events(&EventFilter { newest_first: true, limit: Some(1), ..Default::default() })?.into_iter().next();
    let Some(template) = from.or(latest.as_ref()) else {
        return Ok([
            ("title", "Männerkreis"),
            ("event_date", ""),
            ("start_time", "19:00"),
            ("end_time", "21:30"),
            ("max_participants", "8"),
            ("city", "Straubing"),
            ("is_published", ""),
        ]
        .into_iter()
        .map(|(k, v)| (k.to_string(), v.to_string()))
        .collect());
    };
    let base = match &latest {
        Some(l) if l.event_date > today => l.event_date.clone(),
        _ => today,
    };
    let mut values = event_form_values(template);

    values.insert("event_date".into(), next_same_weekday(&template.event_date, &add_days(&base, 11)));
    values.insert("is_published".into(), String::new());

    Ok(values)
}

static EMAIL: LazyLock<Regex> = LazyLock::new(|| Regex::new(r"^[^\s@]+@[^\s@]+\.[^\s@]+$").unwrap());

pub struct PersonForm {
    pub values: Values,
    pub errors: Errors,
    pub person: Option<Person>,
}

/// A person from the back office's forms; `errors` names what is missing.
pub fn read_person_form(form: &Form) -> PersonForm {
    let values: Values = [
        ("first_name", field(form, "first_name", 100)),
        ("last_name", field(form, "last_name", 100)),
        ("email", field(form, "email", 200).to_lowercase()),
        ("phone", field(form, "phone", 50)),
    ]
    .into_iter()
    .map(|(k, v)| (k.to_string(), v))
    .collect();
    let mut errors = Errors::new();

    if values["first_name"].is_empty() {
        errors.insert("first_name".into(), "Bitte gib den Vornamen an.".into());
    }

    if !EMAIL.is_match(&values["email"]) {
        errors.insert("email".into(), "Bitte prüfe die E-Mail-Adresse.".into());
    }

    let person = errors.is_empty().then(|| Person {
        first_name: values["first_name"].clone(),
        last_name: values["last_name"].clone(),
        email: values["email"].clone(),
        phone: values["phone"].clone(),
    });

    PersonForm { values, errors, person }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn form(pairs: &[(&str, &str)]) -> Form {
        pairs.iter().map(|(k, v)| (k.to_string(), v.to_string())).collect()
    }

    #[test]
    fn reads_and_checks_the_event_form() {
        let bad = read_event_form(&form(&[
            ("event_date", "2099-02-30"),
            ("start_time", "7 Uhr"),
            ("max_participants", "0"),
            ("coordinates", "x"),
        ]));

        assert!(bad.input.is_none());
        assert_eq!(bad.errors.len(), 5);

        let ok = read_event_form(&form(&[
            ("title", " Männerkreis "),
            ("event_date", "2099-03-01"),
            ("start_time", "19:00"),
            ("max_participants", "8"),
            ("coordinates", "48,8817; 12,5731"),
            ("is_published", "on"),
        ]));
        let input = ok.input.unwrap();

        assert_eq!(input.title, "Männerkreis");
        assert_eq!((input.latitude, input.longitude), (Some(48.8817), Some(12.5731)));
        assert!(input.is_published);
    }

    #[test]
    fn notes() {
        assert_eq!(note_of(Some("sent-1")).unwrap().0, "Die Nachricht ist an eine Person rausgegangen.");
        assert_eq!(note_of(Some("sent-4")).unwrap().0, "Die Nachricht ist an 4 Personen rausgegangen.");
        assert_eq!(note_of(Some("duplicate")).unwrap().1, Tone::Error);
        assert_eq!(note_of(Some("saved")).unwrap().1, Tone::Success);
        assert!(note_of(Some("bogus")).is_none());
        assert_eq!(field(&form(&[("a", "  abcdef ")]), "a", 3), "abc");
    }

    #[test]
    fn suggests_the_next_evening_on_the_same_weekday() {
        let store = Store::memory();
        let blank = suggest_event(&store, None, Some("2026-12-06")).unwrap();

        assert_eq!(blank["start_time"], "19:00");

        // A Friday.
        store
            .create_event(&EventInput {
                title: "Kreis".into(),
                event_date: "2026-12-11".into(),
                start_time: "19:00".into(),
                max_participants: 6,
                ..Default::default()
            })
            .unwrap();

        let next = suggest_event(&store, None, Some("2026-12-06")).unwrap();

        assert_eq!(next["event_date"], "2026-12-25");
        assert_eq!(next["max_participants"], "6");
        assert_eq!(next["is_published"], "");
    }
}

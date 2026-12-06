//! Share and search metadata for one event.
use std::sync::LazyLock;

use regex::Regex;

use super::records::Event;
use super::site::site;
use super::time::{format_date_long, format_day_month_year, format_time_range};

/// Chat previews show more than a SERP's ~160 chars, so budget for the preview.
const DESCRIPTION_LIMIT: usize = 200;
/// What a SERP shows of a <title>.
const TITLE_LIMIT: usize = 60;

static TAG: LazyLock<Regex> = LazyLock::new(|| Regex::new(r"<[^>]*>").unwrap());
static ASCII_SPACE: LazyLock<Regex> = LazyLock::new(|| Regex::new(r"[ \t\r\n]+").unwrap());
static TRAILING: LazyLock<Regex> = LazyLock::new(|| Regex::new(r"[\s.,;:–-]+$").unwrap());

/// Strip inline HTML so a value is safe as plain text.
pub fn strip_html(value: &str) -> String {
    let mut out = value.to_string();

    loop {
        let next = TAG.replace_all(&out, "").into_owned();

        if next == out {
            break;
        }

        out = next;
    }

    // ASCII whitespace only: a no-break space binds a dash to its word on purpose.
    ASCII_SPACE.replace_all(&out, " ").trim_matches(|c: char| c.is_whitespace()).to_string()
}

fn char_len(s: &str) -> usize {
    s.encode_utf16().count()
}

/// The first `n` UTF-16 units, as JavaScript's `slice` counts.
fn slice16(s: &str, n: usize) -> String {
    let mut units = 0;
    let mut out = String::new();

    for c in s.chars() {
        units += c.len_utf16();

        if units > n {
            break;
        }

        out.push(c);
    }

    out
}

/// Cut to `limit` on a word boundary.
fn truncate(text: &str, limit: usize) -> String {
    if char_len(text) <= limit {
        return text.to_string();
    }

    let cut = slice16(text, limit - 1);
    let kept = match cut.rfind(' ') {
        Some(space) if char_len(&cut[..space]) > limit / 2 => cut[..space].to_string(),
        _ => cut,
    };

    format!("{}…", TRAILING.replace(&kept, ""))
}

/// The event's own title, or the circle's name when it was left empty.
pub fn event_name(event: &Event) -> String {
    let name = strip_html(&event.title);

    if name.is_empty() { site().site_name.clone() } else { name }
}

/// City, then venue name, then home town.
pub fn event_place(event: &Event) -> String {
    [event.city.trim(), event.location.trim()]
        .into_iter()
        .find(|s| !s.is_empty())
        .map(String::from)
        .unwrap_or_else(|| site().geo.locality.clone())
}

/// "Freitag, 16. Oktober 2026, 19:00–21:30 Uhr", or empty without a date and time.
fn event_when(event: &Event) -> String {
    [format_date_long(&event.event_date), format_time_range(&event.start_time, &event.end_time)]
        .into_iter()
        .filter(|s| !s.is_empty())
        .collect::<Vec<_>>()
        .join(", ")
}

/// The single line answering "when and where" for a forwarded link.
pub fn event_when_where(event: &Event) -> String {
    let when = event_when(event);
    let place = event_place(event);

    if when.is_empty() { format!("Männerkreis in {place}") } else { format!("{when} in {place}") }
}

fn status_sentence(event: &Event) -> String {
    if event.is_past {
        return "Dieser Abend hat bereits stattgefunden.".into();
    }

    if event.is_full {
        return "Der Abend ist ausgebucht.".into();
    }

    if event.max_participants > 0 && event.available_spots > 0 {
        return format!("Noch {} von {} Plätzen frei.", event.available_spots, event.max_participants);
    }

    "Du kannst dich online anmelden und ohne Vorerfahrung teilnehmen.".into()
}

fn as_sentence(text: &str) -> String {
    if text.ends_with(['.', '!', '?', '…']) { text.to_string() } else { format!("{text}.") }
}

/// The first sentence: up to the first ".", "!" or "?" followed by white space.
fn first_sentence(text: &str) -> &str {
    let mut prev: Option<char> = None;

    for (i, c) in text.char_indices() {
        if c.is_whitespace() && matches!(prev, Some('.' | '!' | '?')) {
            return &text[..i];
        }

        prev = Some(c);
    }

    text
}

fn tail_sentence(event: &Event) -> String {
    let stripped = strip_html(&event.description);
    let own = first_sentence(&stripped).trim();

    if !own.is_empty() {
        return as_sentence(own);
    }

    let fee = event.cost_basis.trim();

    if fee.is_empty() { "Teilnahme auf Spendenbasis.".into() } else { as_sentence(fee) }
}

pub struct Detail {
    pub label: String,
    pub value: String,
}

pub struct EventMeta {
    pub title: String,
    /// No SERP length pressure, so this carries the weekday and place too.
    pub og_title: String,
    /// Shared by `<meta name="description">`, `og:description` and the JSON-LD.
    pub description: String,
    pub image: String,
    pub image_alt: String,
    /// Structured data only, never the share card.
    pub extra_image: Option<String>,
    /// Fields for `twitter:label1/data1` and `label2/data2`.
    pub details: Vec<Detail>,
}

fn admin_image(event: &Event, site_url: &str) -> Option<String> {
    let raw = event.image_url.as_deref()?.trim();

    if raw.is_empty() {
        return None;
    }

    let resolved = url::Url::parse(site_url).ok()?.join(raw).ok()?;

    matches!(resolved.scheme(), "http" | "https").then(|| resolved.to_string())
}

pub fn build_event_meta(event: &Event, site_url: &str) -> EventMeta {
    let s = site();
    let name = event_name(event);
    let place = event_place(event);
    let day = format_day_month_year(&event.event_date);
    let long_date = format_date_long(&event.event_date);
    let image = format!("{}/images/og-default.png?v=14", site_url.trim_end_matches('/'));
    let brand =
        if name.to_lowercase().contains(&s.site_name.to_lowercase()) { String::new() } else { format!(" – {}", s.site_name) };
    let elsewhere = place.to_lowercase() != s.geo.locality.to_lowercase();
    let base = if day.is_empty() {
        name.clone()
    } else {
        format!("{name} am {day}{}", if elsewhere { format!(" in {place}") } else { String::new() })
    };
    let with_brand = format!("{base}{brand}");
    let title = if !elsewhere || char_len(&with_brand) <= TITLE_LIMIT { with_brand } else { base };
    let description = truncate(
        &[event_when_where(event), status_sentence(event), tail_sentence(event)]
            .iter()
            .map(|s| as_sentence(s))
            .collect::<Vec<_>>()
            .join(" "),
        DESCRIPTION_LIMIT,
    );

    EventMeta {
        title,
        og_title: if long_date.is_empty() { format!("{name} in {place}") } else { format!("{name} am {long_date} in {place}") },
        description,
        image,
        image_alt: s.site_name.clone(),
        extra_image: admin_image(event, site_url),
        details: vec![
            Detail {
                label: if event.is_past { "Termin (vorbei)".into() } else { "Termin".into() },
                value: {
                    let w = event_when(event);
                    if w.is_empty() { "Termin folgt".into() } else { w }
                },
            },
            Detail { label: "Ort".into(), value: place },
        ],
    }
}

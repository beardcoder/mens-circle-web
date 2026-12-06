//! The pure shared code, as the TypeScript tests held it: time (time.test.ts), seats
//! and words (seats.test.ts), the event summaries (event-status.test.ts) and the share
//! metadata (event-meta.test.ts). Pure string assertions: no database, no server.
use chrono::{DateTime, Utc};
use mens_circle::shared::event_meta::{build_event_meta, event_place, event_when_where, strip_html};
use mens_circle::shared::event_status::{Action, Fee, NextEventStatus, SummaryState, date_status, event_view, split_fee};
use mens_circle::shared::records::{Event, EventRow};
use mens_circle::shared::seats::{Seats, seat_fill, seat_slots};
use mens_circle::shared::time::{
    add_days, day_seal, event_day, event_start, format_date_long, format_date_short, format_day_month_year, format_time_range, is_past,
    today_berlin, zoned_time,
};
use mens_circle::shared::words::{accent_last_word, after_words, split_text, split_words};

fn at(iso: &str) -> DateTime<Utc> {
    DateTime::parse_from_rfc3339(iso).unwrap().with_timezone(&Utc)
}

/* ── time.test.ts ───────────────────────────────────────────────────────── */

#[test]
fn labels_read_the_calendar_day_whatever_the_stored_form() {
    for stored in ["2026-09-18", "2026-09-18T00:00:00.000Z"] {
        assert_eq!(format_date_long(stored), "Freitag, 18. September 2026");
        assert_eq!(format_day_month_year(stored), "18. September 2026");
        assert_eq!(format_date_short(stored), "18.09.2026");
        assert_eq!(event_day(stored), "2026-09-18");
    }

    assert_eq!(day_seal("2026-01-01").0, "01");
    assert!(day_seal("2026-01-01").1.starts_with("Jan"));
    assert_eq!(format_date_long(""), "");
    assert_eq!(format_date_long("kein Datum"), "");
}

#[test]
fn one_spelling_of_a_time_range_on_pages_and_in_mails() {
    assert_eq!(format_time_range("19:00", "21:30"), "19:00–21:30 Uhr");
    assert_eq!(format_time_range("19:00", ""), "19:00 Uhr");
    assert_eq!(format_time_range("", "21:30"), "");
}

#[test]
fn wall_clock_times_become_the_right_instants_in_summer_and_winter() {
    let summer = zoned_time("2026-07-15", "19:00").unwrap();

    assert_eq!(summer.iso, "2026-07-15T19:00:00+02:00");
    assert_eq!(summer.wall, "20260715T190000");
    assert_eq!(summer.instant, at("2026-07-15T17:00:00Z"));
    assert_eq!(zoned_time("2026-12-10", "19:00").unwrap().instant, at("2026-12-10T18:00:00Z"));
    assert_eq!(zoned_time("2026-12-10", "19:00").unwrap().iso, "2026-12-10T19:00:00+01:00");
    // The days the clocks change: before and after the switch.
    assert_eq!(zoned_time("2026-03-29", "01:30").unwrap().iso, "2026-03-29T01:30:00+01:00");
    assert_eq!(zoned_time("2026-03-29", "19:00").unwrap().iso, "2026-03-29T19:00:00+02:00");
    assert_eq!(zoned_time("2026-10-25", "19:00").unwrap().iso, "2026-10-25T19:00:00+01:00");
    assert!(zoned_time("2026-10-25", "abends").is_none());
    assert_eq!(event_start("2026-07-15", ""), Some(at("2026-07-14T22:00:00Z")));
}

#[test]
fn today_and_the_past_follow_berlin_midnight_not_utc_midnight() {
    // 23:30 UTC on 14 July is already 15 July in Berlin.
    let late_night = at("2026-07-14T23:30:00Z");

    assert_eq!(today_berlin(late_night), "2026-07-15");
    assert!(is_past("2026-07-14", late_night));
    assert!(!is_past("2026-07-15", late_night));
    // 22:30 UTC on 14 July is still the 14th in winter time, but the 15th in summer.
    assert_eq!(today_berlin(at("2026-01-14T22:30:00Z")), "2026-01-14");
    assert!(!is_past("2026-01-14", at("2026-01-14T22:30:00Z")));
    assert_eq!(add_days("2026-12-31", 1), "2027-01-01");
    assert_eq!(add_days("2026-03-01", -1), "2026-02-28");
}

/* ── seats.test.ts ──────────────────────────────────────────────────────── */

// The bar repeats the seats line in a shape; it must never show more room than exists.

fn seats(total: i64, free: i64) -> Option<Seats> {
    Some(Seats { total, free })
}

#[test]
fn the_bar_fills_with_the_taken_seats() {
    assert_eq!(seat_fill(seats(8, 3)), Some(5.0 / 8.0));
    assert_eq!(seat_fill(seats(12, 12)), Some(0.0));
    assert_eq!(seat_fill(seats(7, 0)), Some(1.0));
}

#[test]
fn free_seats_are_clamped_to_the_circle() {
    assert_eq!(seat_fill(seats(6, 9)), Some(0.0));
    assert_eq!(seat_fill(seats(6, -2)), Some(1.0));
}

#[test]
fn no_bar_for_a_past_evening_or_an_evening_without_seats() {
    assert_eq!(seat_fill(None), None);
    assert_eq!(seat_fill(seats(0, 0)), None);
}

#[test]
fn a_title_sets_its_last_word_in_the_accent_one_word_stays_plain() {
    assert_eq!(accent_last_word("Männerkreis im Advent"), ("Männerkreis im".into(), "Advent".into()));
    assert_eq!(accent_last_word(" Männerkreis "), ("Männerkreis".into(), "".into()));
}

#[test]
fn the_seat_bar_lists_every_chair_taken_ones_first() {
    assert_eq!(seat_slots(seats(8, 3)), Some(vec![true, true, true, true, true, false, false, false]));
    assert_eq!(seat_slots(seats(48, 24)).unwrap().len(), 24);
    assert_eq!(seat_slots(seats(48, 24)).unwrap().iter().filter(|t| **t).count(), 12);
    assert_eq!(seat_slots(None), None);
    assert_eq!(seat_slots(seats(0, 0)), None);
}

/* ── event-status.test.ts ───────────────────────────────────────────────── */

/// The public event of the TypeScript tests: upcoming, 3 of 8 seats free.
fn status_event(f: impl FnOnce(&mut Event)) -> Event {
    let mut e = Event::from_row(EventRow {
        id: "e1".into(),
        title: "Männerkreis".into(),
        slug: "2026-09-18".into(),
        event_date: "2026-09-18".into(),
        start_time: "19:00".into(),
        end_time: "21:30".into(),
        location: "Gemeindehaus".into(),
        city: "Straubing".into(),
        max_participants: 8,
        seats_taken: 5,
        ..Default::default()
    });

    e.is_past = false;
    e.available_spots = 3;
    e.is_full = false;
    f(&mut e);
    e
}

#[test]
fn split_fee_brackets_separators_nothing() {
    let fee = |main: &str, note: &str| Fee { main: main.into(), note: note.into() };

    assert_eq!(split_fee("Auf Spendenbasis (Empfehlung 15–25 €)"), fee("Auf Spendenbasis", "Empfehlung 15–25 €"));
    assert_eq!(split_fee("Spendenbasis, Richtwert 20 €"), fee("Spendenbasis", "Richtwert 20 €"));
    assert_eq!(split_fee("Spendenbasis; ab 10 €"), fee("Spendenbasis", "ab 10 €"));
    assert_eq!(split_fee("20 €"), fee("20 €", ""));
    assert_eq!(split_fee("   "), fee("Spendenbasis", "Du gibst, was für dich machbar ist"));
}

#[test]
fn event_view_open_full_and_past() {
    let open = event_view(&status_event(|_| {}), "Nächster Termin", true);

    assert_eq!(open.state, SummaryState::Open);
    assert_eq!(open.title, ("Freitag,".into(), "18. September 2026".into()));
    assert_eq!(open.datetime, "2026-09-18");
    assert_eq!(open.facts.time, "19:00–21:30 Uhr");
    assert_eq!(open.facts.place, "Straubing");
    assert_eq!(open.facts.fee, "Spendenbasis");
    assert_eq!(open.facts.seats, "3 von 8 Plätzen frei");
    assert_eq!(open.seats, Some(Seats { total: 8, free: 3 }));
    assert!(matches!(open.action, Some(Action { ref label, ref href }) if label == "Zur Anmeldung" && href == "/event/2026-09-18"));

    let full = event_view(
        &status_event(|e| {
            e.is_full = true;
            e.available_spots = 0;
        }),
        "Termin",
        true,
    );

    assert_eq!(full.state, SummaryState::Full);
    assert_eq!(full.kicker, "Termin · ausgebucht");
    assert_eq!(full.facts.seats, "Ausgebucht");
    assert_eq!(full.action.unwrap().label, "Zum Termin");

    let past = event_view(&status_event(|e| e.is_past = true), "Termin", true);

    assert_eq!(past.state, SummaryState::Past);
    assert_eq!(past.seats, None);
    assert!(past.action.is_none());
    assert_eq!(past.facts.seats, "Hat stattgefunden");
    assert_eq!(event_view(&status_event(|e| e.start_time = String::new()), "Termin", false).facts.time, "Abends");
    assert!(event_view(&status_event(|_| {}), "Termin", false).action.is_none());
}

#[test]
fn date_status_only_a_scheduled_list_has_a_next_date() {
    let e = status_event(|_| {});

    assert_eq!(date_status(NextEventStatus::Scheduled, Some(&e)).next.unwrap().slug, "2026-09-18");
    assert!(date_status(NextEventStatus::None, None).next.is_none());
    assert!(date_status(NextEventStatus::Unavailable, Some(&e)).next.is_none());
}

#[test]
fn words_each_word_its_index_tags_and_no_break_spaces_left_alone() {
    let words = split_words("Ein <em>ehrlicher</em> Abend\u{a0}– für dich");

    assert_eq!(words.count, 5);
    assert!(words.html.contains(r#"<em><span data-word class="inline-block" style="--i: 1">ehrlicher</span></em>"#));
    assert!(words.html.contains("Abend\u{a0}–</span>"));
    assert!(split_text("A & <b>").html.contains("&amp;"));
    assert!(!split_text("A & <b>").html.contains("<b>"));
    assert_eq!(after_words(3, 0), "--enter-delay: 0.08s");
    assert_eq!(after_words(3, 2), "--enter-delay: 0.24s");
}

/* ── event-meta.test.ts ─────────────────────────────────────────────────── */

const SITE: &str = "https://mens-circle.de";

/// The public event of the TypeScript tests: upcoming, 4 of 12 seats free.
fn meta_event(f: impl FnOnce(&mut Event)) -> Event {
    let mut e = Event::from_row(EventRow {
        id: "evt-1".into(),
        title: "Männerkreis".into(),
        slug: "2026-09-18".into(),
        description: "Ein Abend über Grenzen. Wir beginnen mit einer Runde.".into(),
        event_date: "2026-09-18T00:00:00.000Z".into(),
        start_time: "19:00".into(),
        end_time: "21:30".into(),
        location: "Praxis Sommer".into(),
        street: "Ahornstraße 15".into(),
        postal_code: "94315".into(),
        city: "Straubing".into(),
        latitude: Some(48.8777),
        longitude: Some(12.5731),
        max_participants: 12,
        cost_basis: "Spendenbasis".into(),
        seats_taken: 8,
        ..Default::default()
    });

    e.is_past = false;
    e.available_spots = 4;
    e.is_full = false;
    f(&mut e);
    e
}

#[test]
fn held_outside_the_home_town_the_title_names_the_place_before_the_brand() {
    let meta = build_event_meta(
        &meta_event(|e| {
            e.city = "Geiselhöring".into();
            e.location = "Gasthaus".into();
        }),
        SITE,
    );

    assert_eq!(meta.title, "Männerkreis am 18. September 2026 in Geiselhöring");
    assert!(meta.title.chars().count() <= 60);
    // Short enough, both stay.
    let short = build_event_meta(
        &meta_event(|e| {
            e.title = "Kreis".into();
            e.city = "Bogen".into();
            e.event_date = "2026-05-02".into();
        }),
        SITE,
    );

    assert_eq!(short.title, "Kreis am 2. Mai 2026 in Bogen – Männerkreis Niederbayern");
}

#[test]
fn the_share_title_and_description_carry_date_time_place_and_seats() {
    let meta = build_event_meta(&meta_event(|_| {}), SITE);

    // The single question a forwarded link has to answer, in the bold line.
    assert_eq!(meta.og_title, "Männerkreis am Freitag, 18. September 2026 in Straubing");
    // The <title> stays short enough to survive a SERP and names the brand once.
    assert_eq!(meta.title, "Männerkreis am 18. September 2026 – Männerkreis Niederbayern");
    assert!(meta.title.chars().count() <= 60);
    assert!(meta.description.contains("Freitag, 18. September 2026, 19:00–21:30 Uhr in Straubing"));
    assert!(meta.description.contains("Noch 4 von 12 Plätzen frei."));
    // The evening's own first sentence closes it out.
    assert!(meta.description.contains("Ein Abend über Grenzen."));
    assert!(meta.description.encode_utf16().count() <= 200);

    let details: Vec<(&str, &str)> = meta.details.iter().map(|d| (d.label.as_str(), d.value.as_str())).collect();

    assert_eq!(details, [("Termin", "Freitag, 18. September 2026, 19:00–21:30 Uhr"), ("Ort", "Straubing")]);
}

#[test]
fn a_full_evening_and_a_past_one_say_so() {
    let full = build_event_meta(
        &meta_event(|e| {
            e.is_full = true;
            e.available_spots = 0;
        }),
        SITE,
    );
    let past = build_event_meta(&meta_event(|e| e.is_past = true), SITE);

    assert!(full.description.contains("ausgebucht"));
    assert!(past.description.contains("bereits stattgefunden"));
    // No seat count is promised in either state.
    assert!(!past.description.contains("Plätzen frei"));
}

#[test]
fn the_brand_is_appended_once_never_twice() {
    // An empty admin title falls back to the circle's own name; appending the site
    // name again would say it twice.
    assert_eq!(build_event_meta(&meta_event(|e| e.title = "   ".into()), SITE).title, "Männerkreis Niederbayern am 18. September 2026");
    assert_eq!(
        build_event_meta(&meta_event(|e| e.title = "Wintersonnwende".into()), SITE).title,
        "Wintersonnwende am 18. September 2026 – Männerkreis Niederbayern"
    );
}

#[test]
fn events_use_the_static_poster_and_extra_images_stay_original() {
    let meta = build_event_meta(&meta_event(|_| {}), SITE);

    assert_eq!(meta.image, "https://mens-circle.de/images/og-default.png?v=14");
    assert_eq!(build_event_meta(&meta_event(|e| e.available_spots = 3), SITE).image, meta.image);
    assert_eq!(meta.extra_image, None);
    assert_eq!(
        build_event_meta(&meta_event(|e| e.image_url = Some("https://cdn.example/abend.jpg".into())), SITE).extra_image.as_deref(),
        Some("https://cdn.example/abend.jpg")
    );
}

#[test]
fn missing_or_unparseable_dates_never_produce_a_half_written_line() {
    let meta = build_event_meta(
        &meta_event(|e| {
            e.event_date = "not-a-date".into();
            e.start_time = String::new();
            e.end_time = String::new();
        }),
        SITE,
    );

    assert_eq!(meta.og_title, "Männerkreis in Straubing");
    assert_eq!(meta.title, "Männerkreis – Männerkreis Niederbayern");
    assert!(meta.description.starts_with("Männerkreis in Straubing."));
    assert_eq!(
        event_when_where(&meta_event(|e| {
            e.event_date = String::new();
            e.start_time = String::new();
            e.end_time = String::new();
        })),
        "Männerkreis in Straubing"
    );
}

#[test]
fn the_place_falls_back_city_venue_home_town() {
    assert_eq!(event_place(&meta_event(|_| {})), "Straubing");
    assert_eq!(event_place(&meta_event(|e| e.city = String::new())), "Praxis Sommer");
    assert_eq!(
        event_place(&meta_event(|e| {
            e.city = String::new();
            e.location = String::new();
        })),
        "Straubing"
    );
}

#[test]
fn markup_is_stripped_until_stable_so_nothing_escapes_into_a_json_ld_script() {
    // Not a pretty result, but no surviving tag: one pass leaves "</script>" on
    // nested markup, which breaks out of the JSON-LD block.
    let residue = strip_html("<scr<script>ipt>alert(1)</script>");

    assert!(!residue.contains('<'));
    assert!(!residue.to_lowercase().contains("script>"));
    assert_eq!(strip_html("a\n\n  b"), "a b");
    assert!(build_event_meta(&meta_event(|e| e.description = "<b>Fett</b> und klar.".into()), SITE).description.contains("Fett und klar."));
}

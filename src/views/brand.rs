//! The motifs, each one component: the breath pacer, the fire circle, the word mark and
//! the seat bar (CLAUDE.md, "Design").
use maud::{Markup, html};

use super::ui::cx;
use crate::shared::fire_scene::{
    FIGURE, FIGURE_LIT, FLAMES, FREE_SEAT, GROUND, HORIZON, LOGS, SEATS, STARS, STONES, TONES, at_seat, seats_behind, seats_in_front,
};
use crate::shared::seats::{Seats, seat_slots};
use crate::shared::site::site;

const HEXAGON: &str = "200,20 356,110 356,290 200,380 44,290 44,110";

/// The breath pacer: a hexagon that widens for about four seconds and releases for six,
/// with "Ein" or "Aus" in its centre (global.css, "Fire, breath and land"). Decorative;
/// without motion it rests and shows no word. `class` sizes it; empty means `max-w-md`.
pub fn breath_pacer(class: &str) -> Markup {
    let class = if class.is_empty() { "max-w-md" } else { class };

    html! {
        div aria-hidden="true" class=(cx(&["@container relative mx-auto w-full", class])) {
            svg viewBox="0 0 400 400" class="w-full overflow-visible" {
                polygon points=(HEXAGON) fill="none" class="stroke-moss" stroke-width="2" {}
                polygon data-breath="late" points=(HEXAGON) fill="none" class="stroke-moss" stroke-width="3" {}
                polygon data-breath points=(HEXAGON) fill="none" class="stroke-accent" stroke-width="6" {}
            }
            p data-breath-word="in" class="absolute inset-0 grid place-items-center font-display text-[24cqw] leading-none font-extrabold" { "Ein" }
            p data-breath-word="out" class="absolute inset-0 grid place-items-center font-display text-[24cqw] leading-none font-extrabold" { "Aus" }
        }
    }
}

/// left %, delay s, duration s, drift rem. Rust writes these as JavaScript did (`7`, `1.4`, `-3`).
const SPARKS: [(f64, f64, f64, f64); 12] = [
    (47.0, 0.0, 7.0, 2.0),
    (49.0, 1.4, 9.0, -3.0),
    (50.0, 3.1, 6.0, 4.0),
    (51.0, 0.7, 8.0, -1.0),
    (52.0, 4.2, 7.5, 3.0),
    (48.0, 2.2, 10.0, -4.0),
    (53.0, 5.5, 6.5, 2.0),
    (50.0, 1.1, 8.5, 5.0),
    (49.0, 3.8, 7.0, -2.0),
    (51.0, 6.3, 9.0, 3.0),
    (48.0, 7.1, 8.0, 1.0),
    (52.0, 8.4, 6.0, -3.0),
];

/// The fire circle: a wide evening plain with a fire in the middle and men sitting in a
/// circle around it; the place at the front stays free, for the visitor. The horizon's
/// ridges drift with the scroll (`data-ridge`), smoke rises, the flames flicker, and
/// with `sparks` embers rise from the fire (global.css, "Fire, breath and land").
/// Decorative. It is never lower than a fifth of the window's width: the box crops the
/// drawing from the top, and lower than that it would cut the flames and the heads of
/// the men behind the fire. Geometry in `shared::fire_scene`.
pub fn fire_circle(people: bool, sparks: bool, class: &str) -> Markup {
    html! {
        div aria-hidden="true" class=(cx(&["pointer-events-none relative w-full overflow-hidden", "min-h-[20vw]", class])) {
            svg class="block size-full" viewBox="0 0 1440 520" preserveAspectRatio="xMidYMax slice" {
                @for points in STARS.iter() { polygon class="fill-fg-muted" opacity="0.55" points=(points) {} }
                @for layer in HORIZON.iter() {
                    g data-ridge style=(format!("--depth:{}", layer.depth)) { polygon fill=(layer.fill) points=(layer.points) {} }
                }
                @for layer in GROUND.iter() { polygon fill=(layer.fill) points=(layer.points) {} }
                @if people {
                    @for s in SEATS.iter() { polygon fill=(TONES.shadow) opacity="0.7" points=(s.shadow) {} }
                    @for s in seats_behind() {
                        g {
                            @for part in FIGURE { polygon class="fill-fg-muted" points=(at_seat(part, s)) {} }
                            @for facet in FIGURE_LIT { polygon class="fill-accent" opacity="0.85" points=(at_seat(facet, s)) {} }
                        }
                    }
                }
                polygon data-smoke style="--wait:0s" class="fill-fg-muted" points="716,300 728,288 734,304 722,314" {}
                polygon data-smoke style="--wait:-3s" class="fill-fg-muted" points="704,292 714,278 722,296 710,304" {}
                polygon data-smoke style="--wait:-6s" class="fill-fg-muted" points="728,296 740,284 744,300 734,310" {}
                @for stone in STONES.iter() { polygon fill=(stone.fill) points=(stone.points) {} }
                @for points in LOGS { polygon fill="#1a1d1c" points=(points) {} }
                g data-flame="outer" { polygon fill=(TONES.flame_outer) points=(FLAMES.outer) {} }
                g data-flame="inner" { polygon class="fill-accent" points=(FLAMES.inner) {} }
                g data-flame="core" { polygon fill=(TONES.flame_core) points=(FLAMES.core) {} }
                @if people {
                    polygon fill="none" class="stroke-accent" stroke-width="2.5" points=(*FREE_SEAT) {}
                    @for s in seats_in_front() {
                        g {
                            @for part in FIGURE { polygon fill="#1a1d1c" points=(at_seat(part, s)) {} }
                            @for facet in FIGURE_LIT { polygon class="fill-accent" points=(at_seat(facet, s)) {} }
                        }
                    }
                }
            }
            @if sparks {
                @for (left, wait, dur, drift) in SPARKS {
                    span data-spark style=(format!("left:{}%;--wait:{}s;--dur:{}s;--drift:{}rem", left, wait, dur, drift)) {}
                }
            }
        }
    }
}

/// The word mark: the brand name in Big Shoulders Display 800, nothing beside it
/// (CLAUDE.md, "Design"). Size it with `class` (font size).
pub fn lockup(class: &str) -> Markup {
    html! { span class=(cx(&["font-display leading-none font-extrabold", class])) { (site().site_name) } }
}

/// The seat bar: every chair of an evening as a slot in one row, the taken ones filled
/// in the text colour, the free ones outlined in the ember, and under it how many are
/// free, in words ("Noch 3 Plätze frei", "Ausgebucht"). The row repeats the words in a
/// shape (`aria-hidden`). After a registration the next free slot fills
/// (`data-seat='taking'`, the registration's script; global.css). `live` keeps the
/// count on the element for that script.
pub fn seat_bar(seats: Option<Seats>, text: &str, live: bool, class: &str) -> Markup {
    let slots = seat_slots(seats);
    let live_seats = seats.filter(|_| live);

    html! {
        div data-seats data-free=[live_seats.map(|s| s.free)] data-total=[live_seats.map(|s| s.total)] class=(cx(&["grid gap-3", class])) {
            @if let Some(slots) = slots {
                span aria-hidden="true" class="flex gap-1.5" {
                    @for taken in slots {
                        span data-seat=(if taken { "taken" } else { "free" }) class="h-7 min-w-2 flex-1 border-2 border-accent data-[seat=taken]:border-fg data-[seat=taken]:bg-fg data-[seat=taking]:border-fg data-[seat=taking]:bg-fg" {}
                    }
                }
            }
            p data-seat-text class="text-md font-bold text-fg" { (text) }
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn seat_bar_slots_and_live_counts() {
        let bar = seat_bar(Some(Seats { total: 3, free: 1 }), "Noch 1 Platz frei", true, "mt-6").into_string();

        assert!(bar.starts_with("<div data-seats data-free=\"1\" data-total=\"3\" class=\"grid gap-3 mt-6\">"));
        assert_eq!(bar.matches("data-seat=\"taken\"").count(), 2);
        assert_eq!(bar.matches("data-seat=\"free\"").count(), 1);
        assert!(!seat_bar(None, "Ausgebucht", false, "").into_string().contains("data-free"));
    }

    #[test]
    fn fire_circle_without_people_has_no_men() {
        let empty = fire_circle(false, true, "").into_string();

        assert!(!empty.contains("stroke-accent"));
        assert_eq!(empty.matches("data-spark").count(), 12);
        assert!(fire_circle(true, false, "").into_string().contains("stroke-accent"));
    }

    /// Fragments of the drawing the Astro site rendered, number for number.
    #[test]
    fn fire_circle_draws_what_astro_drew() {
        let html = fire_circle(true, true, "").into_string();

        assert!(html.starts_with("<div aria-hidden=\"true\" class=\"pointer-events-none relative w-full overflow-hidden min-h-[20vw]\"><svg class=\"block size-full\" viewBox=\"0 0 1440 520\" preserveAspectRatio=\"xMidYMax slice\"><polygon class=\"fill-fg-muted\" opacity=\"0.55\" points=\"120,66 124,70 120,74 116,70\"></polygon>"));
        assert!(html.contains("<g data-ridge style=\"--depth:0.02\"><polygon fill=\"#c3c6b8\""));
        assert!(html.contains("<polygon class=\"fill-accent\" points=\"860.5,341.4 853.7,355.1 860.5,368.9 865.1,355.1\"></polygon>"));
        assert!(html.contains("<polygon class=\"fill-accent\" points=\"829.6,428.4 815.9,444.4 836.5,444.4\"></polygon></g></svg>"));
        assert!(html.contains("<span data-spark style=\"left:47%;--wait:0s;--dur:7s;--drift:2rem\"></span>"));
        assert!(html.ends_with("<span data-spark style=\"left:52%;--wait:8.4s;--dur:6s;--drift:-3rem\"></span></div>"));
    }
}

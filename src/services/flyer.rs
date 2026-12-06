//! The A4 flyer of one evening as a vector PDF (`/event/<slug>/flyer.pdf`): the
//! statement, the fire circle drawing, the date on a basalt slab cut at one corner,
//! three short promises and where to sign up. Drawn with krilla, which embeds the
//! subset of each TrueType font it uses; the fonts are compiled in.
//!
//! The layout follows the pdfkit original point for point: pdfkit places a line of
//! text by the top of its ascender (`y + ascent × size`), measures a string by its
//! shaped advances (kerning included) and aligns right inside a given width; the
//! helpers below do the same.
use std::sync::LazyLock;

use krilla::Document;
use krilla::color::rgb;
use krilla::geom::{Path, PathBuilder, Point, Rect};
use krilla::metadata::Metadata;
use krilla::num::NormalizedF32;
use krilla::page::PageSettings;
use krilla::paint::{Fill, FillRule, Stroke};
use krilla::surface::Surface;
use krilla::text::{Font, TextDirection};

use crate::config::Config;
use crate::shared::brand::{BRAND, MAIL};
use crate::shared::fire_scene::{
    FIGURE, FIGURE_LIT, FIRE, FLAMES, FREE_SEAT, GROUND, HORIZON, LOGS, SEATS, STARS, STONES, TONES, at_seat, parse_points, seats_behind,
    seats_in_front,
};
use crate::shared::format::full_address;
use crate::shared::records::Event;
use crate::shared::site::site;
use crate::shared::time::{format_date_long, format_time_range};

const W: f64 = 595.28; // A4 in points
const H: f64 = 841.89;
const M: f64 = 42.0; // the page's margin
const SCENE_HEIGHT: f64 = 520.0;
const PROMISES: [&str; 3] = ["Auf Spendenbasis", "Ohne Vorerfahrung", "Zuhören reicht"];

/// What the endpoint answers when there is no event of that slug (404, `no-store`).
pub const NOT_FOUND_MESSAGE: &str = "Zu diesem Termin gibt es keinen Flyer.";
/// What the endpoint answers when the event could not be read (503, `no-store`).
pub const UNAVAILABLE_MESSAGE: &str = "Der Termin konnte gerade nicht geladen werden.";
pub const CONTENT_TYPE: &str = "application/pdf";

/// The `Content-Disposition` of the flyer: shown inline, saved as `maennerkreis-<slug>.pdf`.
pub fn content_disposition(slug: &str) -> String {
    format!("inline; filename=\"maennerkreis-{slug}.pdf\"")
}

/// One of the flyer's three fonts: krilla's handle for drawing, the face's metrics for measuring.
struct FlyerFont {
    font: Font,
    data: &'static [u8],
    units_per_em: f64,
    /// `hhea` ascent in font units, the line top pdfkit measures from.
    ascent: f64,
}

impl FlyerFont {
    fn new(data: &'static [u8]) -> Self {
        let face = rustybuzz::Face::from_slice(data, 0).expect("flyer font parses");
        let units_per_em = face.units_per_em() as f64;
        let ascent = face.tables().hhea.ascender as f64;
        let font = Font::new(data.to_vec().into(), 0).expect("flyer font loads");

        FlyerFont { font, data, units_per_em, ascent }
    }

    /// The width of `text` at `size`: the shaped advances, as pdfkit's `widthOfString`.
    fn width(&self, text: &str, size: f64) -> f64 {
        words(text).map(|word| self.word_width(word, size)).sum()
    }

    fn word_width(&self, word: &str, size: f64) -> f64 {
        let face = rustybuzz::Face::from_slice(self.data, 0).expect("flyer font parses");
        let mut buffer = rustybuzz::UnicodeBuffer::new();

        buffer.push_str(word);
        buffer.guess_segment_properties();

        let shaped = rustybuzz::shape(&face, &[], buffer);
        let advance: i64 = shaped.glyph_positions().iter().map(|p| p.x_advance as i64).sum();

        advance as f64 * size / self.units_per_em
    }
}

/// The pieces pdfkit shapes one at a time: each word with the space or tab after it.
/// Nothing is kerned across a word's end, so "DIE ANDEREN" keeps the full space
/// before the A.
fn words(text: &str) -> impl Iterator<Item = &str> {
    text.split_inclusive([' ', '\t'])
}

/// Big Shoulders Display 800 and Public Sans 400 and 700, as the site uses them.
struct Fonts {
    display: FlyerFont,
    text: FlyerFont,
    bold: FlyerFont,
}

static FONTS: LazyLock<Fonts> = LazyLock::new(|| Fonts {
    display: FlyerFont::new(include_bytes!("../../assets/pdf-fonts/display-800.ttf")),
    text: FlyerFont::new(include_bytes!("../../assets/pdf-fonts/text-400.ttf")),
    bold: FlyerFont::new(include_bytes!("../../assets/pdf-fonts/text-700.ttf")),
});

fn colour(hex: &str) -> rgb::Color {
    let channel = |i: usize| u8::from_str_radix(hex.get(i..i + 2).unwrap_or("00"), 16).unwrap_or(0);

    rgb::Color::new(channel(1), channel(3), channel(5))
}

fn polygon_path(points: &[(f64, f64)]) -> Option<Path> {
    let mut builder = PathBuilder::new();

    for (i, (x, y)) in points.iter().enumerate() {
        if i == 0 {
            builder.move_to(*x as f32, *y as f32);
        } else {
            builder.line_to(*x as f32, *y as f32);
        }
    }

    builder.close();
    builder.finish()
}

/// The page as pdfkit's chained calls drew it: fills, one stroke, and lines of text.
struct Painter<'a, 'b> {
    surface: &'a mut Surface<'b>,
}

impl Painter<'_, '_> {
    fn fill(&mut self, path: Option<Path>, hex: &str, opacity: f64) {
        let Some(path) = path else {
            return;
        };

        self.surface.set_stroke(None);
        self.surface.set_fill(Some(Fill {
            paint: colour(hex).into(),
            opacity: NormalizedF32::new(opacity as f32).unwrap_or(NormalizedF32::ONE),
            rule: FillRule::NonZero,
        }));
        self.surface.draw_path(&path);
    }

    fn rect(&mut self, x: f64, y: f64, w: f64, h: f64, hex: &str) {
        let path = Rect::from_xywh(x as f32, y as f32, w as f32, h as f32).map(|r| {
            let mut builder = PathBuilder::new();

            builder.push_rect(r);
            builder.finish()
        });

        self.fill(path.flatten(), hex, 1.0);
    }

    fn polygon(&mut self, points: &[(f64, f64)], hex: &str, opacity: f64) {
        self.fill(polygon_path(points), hex, opacity);
    }

    fn stroke_polygon(&mut self, points: &[(f64, f64)], hex: &str, width: f64) {
        let Some(path) = polygon_path(points) else {
            return;
        };

        self.surface.set_fill(None);
        self.surface.set_stroke(Some(Stroke { paint: colour(hex).into(), width: width as f32, ..Default::default() }));
        self.surface.draw_path(&path);
        self.surface.set_stroke(None);
    }

    /// One line of text whose ascender top sits at `y`.
    fn text(&mut self, font: &FlyerFont, size: f64, hex: &str, text: &str, x: f64, y: f64) {
        if text.is_empty() {
            return;
        }

        let baseline = y + font.ascent / font.units_per_em * size;

        self.surface.set_stroke(None);
        self.surface.set_fill(Some(Fill { paint: colour(hex).into(), opacity: NormalizedF32::ONE, rule: FillRule::NonZero }));
        let mut x = x;

        for word in words(text) {
            self.surface.draw_text(
                Point::from_xy(x as f32, baseline as f32),
                font.font.clone(),
                size as f32,
                word,
                false,
                TextDirection::LeftToRight,
            );
            x += font.word_width(word, size);
        }
    }

    /// One line set flush right in the box from `x` that is `width` wide (trailing space not counted).
    #[allow(clippy::too_many_arguments)]
    fn text_right(&mut self, font: &FlyerFont, size: f64, hex: &str, text: &str, x: f64, y: f64, width: f64) {
        let used = font.width(text.trim_end(), size);

        self.text(font, size, hex, text, x + width - used, y);
    }
}

/// The flyer of `event`; `site_url` ("https://mens-circle.de/") names the sign-up page on it.
pub fn render_flyer(event: &Event, site_url: &str) -> Result<Vec<u8>, String> {
    let fonts = &*FONTS;
    let name = &site().site_name;
    let date = format_date_long(&event.event_date);
    let mut document = Document::new();

    document.set_metadata(Metadata::new().title(format!("{name}, {date}")).authors(vec![name.clone()]));

    let settings = PageSettings::from_wh(W as f32, H as f32).ok_or("page size")?;
    let mut page = document.start_page_with(settings);
    let mut surface = page.surface();
    let mut p = Painter { surface: &mut surface };

    // Scene coordinates (1440 × 520) to the page: enlarged, centred on the fire, the sides run off the page.
    let k = 0.55;
    let scene_top = 296.0;
    let place = |points: &str| -> Vec<(f64, f64)> {
        parse_points(points).into_iter().map(|(x, y)| (W / 2.0 + (x - FIRE.x) * k, scene_top + y * k)).collect()
    };

    p.rect(0.0, 0.0, W, H, BRAND.paper);

    p.text(&fonts.display, 17.0, BRAND.ink, name, M, 36.0);
    p.text_right(&fonts.text, 10.0, MAIL.muted, "Raum Straubing", M, 40.0, W - 2.0 * M);
    p.rect(M, 66.0, W - 2.0 * M, 2.0, BRAND.ink);

    for (i, line) in ["EINER REDET.", "DIE ANDEREN", "HÖREN ZU."].iter().enumerate() {
        p.text(&fonts.display, 76.0, BRAND.ink, line, M, 84.0 + i as f64 * 75.0);
    }

    for star in STARS.iter() {
        p.polygon(&place(star), MAIL.muted, 0.55);
    }

    for layer in HORIZON.iter().chain(GROUND.iter()) {
        p.polygon(&place(&layer.points), layer.fill, 1.0);
    }

    for seat in SEATS.iter() {
        p.polygon(&place(&seat.shadow), TONES.shadow, 0.7);
    }

    for seat in seats_behind() {
        for part in FIGURE {
            p.polygon(&place(&at_seat(part, seat)), MAIL.muted, 1.0);
        }

        for facet in FIGURE_LIT {
            p.polygon(&place(&at_seat(facet, seat)), BRAND.accent, 0.85);
        }
    }

    for stone in STONES.iter() {
        p.polygon(&place(&stone.points), stone.fill, 1.0);
    }

    for log in LOGS {
        p.polygon(&place(log), BRAND.ink, 1.0);
    }

    p.polygon(&place(FLAMES.outer), TONES.flame_outer, 1.0);
    p.polygon(&place(FLAMES.inner), BRAND.accent, 1.0);
    p.polygon(&place(FLAMES.core), TONES.flame_core, 1.0);
    p.stroke_polygon(&place(&FREE_SEAT), BRAND.accent, 1.4);

    for seat in seats_in_front() {
        for part in FIGURE {
            p.polygon(&place(&at_seat(part, seat)), BRAND.ink, 1.0);
        }

        for facet in FIGURE_LIT {
            p.polygon(&place(&at_seat(facet, seat)), BRAND.accent, 1.0);
        }
    }

    let scene_bottom = scene_top + SCENE_HEIGHT * k;

    p.rect(0.0, scene_bottom - 0.5, W, 40.0, TONES.soil);

    // The date on a basalt slab, cut at one corner, with the ember bar.
    let (sx, sy, sw, sh, cut) = (M, scene_bottom - 14.0, W - 2.0 * M, 160.0, 26.0);

    p.polygon(&[(sx, sy), (sx + sw, sy), (sx + sw, sy + sh - cut), (sx + sw - cut, sy + sh), (sx, sy + sh)], BRAND.ink, 1.0);
    p.rect(sx, sy, 8.0, sh, BRAND.accent);

    let tx = sx + 32.0;
    let tw = sw - 64.0;
    let date_size = f64::min(44.0, (44.0 * tw) / fonts.display.width(&date, 44.0));
    let address = full_address(&event.street, &event.postal_code, &event.city);

    p.text(&fonts.bold, 11.0, MAIL.link_on_ink, &event.title, tx, sy + 18.0);
    p.text(&fonts.display, date_size, BRAND.paper, &date, tx, sy + 32.0);
    p.text(&fonts.display, 30.0, BRAND.paper, &format_time_range(&event.start_time, &event.end_time), tx, sy + 80.0);
    p.text(&fonts.bold, 12.5, BRAND.paper, &event.location, tx, sy + 118.0);
    p.text(&fonts.text, 12.5, MAIL.muted_on_ink, &address, tx, sy + 134.0);

    // Three promises, each behind an ember diamond, at the largest size that keeps them on one line.
    let py = sy + sh + 14.0;
    let gap = 20.0;
    let line_width = |size: f64| -> f64 {
        PROMISES.iter().map(|label| 17.0 + fonts.display.width(label, size)).sum::<f64>() + gap * (PROMISES.len() - 1) as f64
    };
    let mut size = 19.0;

    while line_width(size) > W - 2.0 * M && size > 10.0 {
        size -= 0.5;
    }

    let mut px = M;

    for label in PROMISES {
        p.polygon(&[(px + 5.0, py + 4.0), (px + 10.0, py + 9.0), (px + 5.0, py + 14.0), (px, py + 9.0)], BRAND.accent, 1.0);
        p.text(&fonts.display, size, BRAND.ink, label, px + 17.0, py);
        px += 17.0 + fonts.display.width(label, size) + gap;
    }

    let fy = H - 58.0;
    let host = site_url.strip_prefix("https://").or_else(|| site_url.strip_prefix("http://")).unwrap_or(site_url);
    let host = host.strip_suffix('/').unwrap_or(host);

    p.rect(M, fy, W - 2.0 * M, 2.0, BRAND.ink);
    p.text(&fonts.text, 10.0, MAIL.muted, "Anmeldung", M, fy + 10.0);
    p.text(&fonts.bold, 14.0, BRAND.ink, &format!("{host}/event/{}", event.slug), M, fy + 23.0);
    p.text_right(&fonts.text, 10.0, MAIL.muted, "Fragen", M, fy + 10.0, W - 2.0 * M);
    p.text_right(&fonts.bold, 14.0, BRAND.ink, &site().contact_email, M, fy + 23.0, W - 2.0 * M);

    surface.finish();
    page.finish();

    document.finish().map_err(|err| format!("{err:?}"))
}

/// The flyer of `event`, its sign-up link on the configured public origin (`APP_URL`).
pub fn flyer_pdf(event: &Event, config: &Config) -> Result<Vec<u8>, String> {
    render_flyer(event, &config.app_url)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn widths_follow_the_shaped_advances() {
        let fonts = &*FONTS;
        let one = fonts.display.width("EINER REDET.", 10.0);

        assert!(one > 0.0);
        assert!((fonts.display.width("EINER REDET.", 20.0) - 2.0 * one).abs() < 1e-9);
        assert_eq!(fonts.text.width("", 12.0), 0.0);
        assert!(fonts.bold.width("Fragen", 10.0) > fonts.text.width("Fragen", 10.0) * 0.9);
        // As pdfkit measured it: 4402.5 at 1000 (no kerning between the space and the A).
        assert_eq!(fonts.display.width("DIE ANDEREN", 1000.0), 4402.5);
        assert_eq!(words("Ohne Vorerfahrung").collect::<Vec<_>>(), ["Ohne ", "Vorerfahrung"]);
    }

    #[test]
    fn colours_parse_from_hex() {
        assert_eq!(colour("#e2491b"), rgb::Color::new(0xe2, 0x49, 0x1b));
    }
}

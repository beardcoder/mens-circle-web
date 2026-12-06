//! Geometry of the fire circle (the FireCircle view and the flyer): a wide evening
//! plain, a fire in the middle, men sitting cross-legged around it, the place at the
//! front left free for the visitor. Coordinates in a 1440 × 520 box, straight edges
//! only. The colours of the land are the drawing's own palette (moss, lichen, stone);
//! the people, the fire and the sky take the theme's roles where they are drawn.
//! Polygons are SVG `points` strings, written as the TypeScript wrote them.
use std::f64::consts::PI;
use std::sync::LazyLock;

/// The drawing's own tones beside the land layers: shadows, the soil at the foot, the outer flame and its core.
pub struct Tones {
    pub shadow: &'static str,
    pub soil: &'static str,
    pub flame_outer: &'static str,
    pub flame_core: &'static str,
}

pub const TONES: Tones = Tones { shadow: "#26302b", soil: "#2a3530", flame_outer: "#b8370f", flame_core: "#f4c9a8" };

pub struct Point {
    pub x: f64,
    pub y: f64,
}

pub const FIRE: Point = Point { x: 720.0, y: 412.0 };
const RX: f64 = 190.0;
const RY: f64 = 52.0;
/// Where the plain meets the hills, at the fire.
const GROUND_TOP: f64 = 345.0;

/// Seven places evenly round the fire, 360/7° apart: six men and, at the front centre
/// (90°), the free place for the visitor. Angles run clockwise from the right, as on
/// screen (y grows downwards); with seven places none falls straight behind the fire,
/// and no two men stand behind one another at the sides, as eight or more would on so
/// flat a ring. The ring is close round the fire: the two men behind it sit just
/// beside the flames, and the outer men stay well inside a phone's crop (the box
/// shows about 600 of the 1440 units there).
const PLACES: usize = 7;
const FREE: f64 = 90.0;

#[derive(Debug, Clone, PartialEq)]
pub struct Seat {
    pub x: f64,
    pub y: f64,
    pub scale_x: f64,
    pub scale_y: f64,
    pub front: bool,
    pub shadow: String,
}

/// A number as JavaScript's `String(n)` writes it (the shortest form that reads back).
fn js(n: f64) -> String {
    if n == 0.0 { "0".into() } else { n.to_string() }
}

/// JavaScript's `n.toFixed(digits)`: a tie rounds away from zero, where Rust's
/// formatting would round to even.
pub fn to_fixed(n: f64, digits: usize) -> String {
    // Negative zero is written without a sign; any other negative keeps it, even "-0.0".
    let n = if n == 0.0 { 0.0 } else { n };
    let scale = 10f64.powi(digits as i32);
    let scaled = n.abs() * scale;

    if scaled.fract() == 0.5 {
        let rounded = (scaled.trunc() + 1.0) / scale * n.signum();

        format!("{rounded:.digits$}")
    } else {
        format!("{n:.digits$}")
    }
}

pub static SEATS: LazyLock<Vec<Seat>> = LazyLock::new(|| {
    let mut seats: Vec<Seat> = (0..PLACES)
        .map(|i| FREE + (360.0 / PLACES as f64) * i as f64)
        .filter(|deg| *deg != FREE)
        .map(|deg| {
            let rad = (deg * PI) / 180.0;
            let depth = (rad.sin() + 1.0) / 2.0; // 0 = far side of the fire, 1 = near side
            let x = FIRE.x + RX * rad.cos();
            let y = FIRE.y + RY * rad.sin();
            // Nearer is larger, and nothing else: every man has the same build.
            let scale = 0.82 + 0.4 * depth;
            // Shadow falls away from the fire, flattened like the ground.
            let dx = x - FIRE.x;
            let dy = (y - FIRE.y) * 2.4;
            let len = match dx.hypot(dy) {
                0.0 => 1.0,
                l => l,
            };
            let sx = x + (dx / len) * 150.0 * scale;
            // A shadow falling away behind the fire stays on the ground, below the horizon.
            let sy = (GROUND_TOP + 6.0).max(y + (dy / len) * 34.0 * scale);

            Seat {
                x,
                y,
                // Figures are drawn lit from the right; mirror those sitting right of the fire.
                scale_x: scale * if x > FIRE.x { -1.0 } else { 1.0 },
                scale_y: scale,
                front: rad.sin() > 0.2,
                shadow: format!(
                    "{},{} {},{} {},{} {},{}",
                    js(x - 40.0 * scale),
                    js(y),
                    js(x + 40.0 * scale),
                    js(y),
                    js(sx + 26.0 * scale),
                    js(sy),
                    js(sx - 26.0 * scale),
                    js(sy)
                ),
            }
        })
        .collect();

    // Drawn from the back to the front, so a nearer man overlaps a farther one.
    seats.sort_by(|a, b| a.y.total_cmp(&b.y));
    seats
});

pub fn seats_behind() -> impl Iterator<Item = &'static Seat> {
    SEATS.iter().filter(|s| !s.front)
}

pub fn seats_in_front() -> impl Iterator<Item = &'static Seat> {
    SEATS.iter().filter(|s| s.front)
}

/// A seated man, cross-legged, base centre at 0,0, the fire to his right.
pub const FIGURE: [&str; 3] =
    ["-46,0 -34,-14 0,-20 34,-14 46,0", "-22,-14 -18,-54 -8,-62 8,-62 18,-54 22,-14", "-7,-90 7,-90 13,-78 7,-66 -7,-66 -13,-78"];
/// Facets that catch the firelight.
pub const FIGURE_LIT: [&str; 3] = ["12,-60 18,-54 22,-14 13,-16", "7,-90 13,-78 7,-66 3,-78", "34,-14 46,0 28,0"];

fn octagon(rx: f64, ry: f64, cy: f64) -> String {
    [0.0, 45.0, 90.0, 135.0, 180.0, 225.0, 270.0, 315.0_f64]
        .iter()
        .map(|d| {
            let r = (d * PI) / 180.0;

            format!("{},{}", to_fixed(FIRE.x + rx * r.cos(), 0), to_fixed(cy + ry * r.sin(), 0))
        })
        .collect::<Vec<_>>()
        .join(" ")
}

/// The free place at the front, drawn as an outline.
pub static FREE_SEAT: LazyLock<String> = LazyLock::new(|| octagon(34.0, 9.0, FIRE.y + RY + 4.0));

pub static STARS: LazyLock<Vec<String>> = LazyLock::new(|| {
    [(120, 70), (310, 150), (470, 40), (640, 110), (900, 60), (1050, 170), (1210, 90), (1340, 200), (230, 240), (1130, 30)]
        .iter()
        .map(|(x, y)| format!("{x},{} {},{y} {x},{} {},{y}", y - 4, x + 4, y + 4, x - 4))
        .collect()
});

pub struct Layer {
    pub fill: &'static str,
    /// How far the layer drifts with the scroll (the view's horizon), if it does.
    pub depth: f64,
    pub points: String,
}

pub static HORIZON: LazyLock<Vec<Layer>> = LazyLock::new(|| {
    vec![
        Layer {
            fill: "#c3c6b8",
            depth: 0.02,
            points: "0,330 200,318 420,326 640,312 860,322 1080,310 1300,320 1440,314 1440,520 0,520".into(),
        },
        Layer {
            fill: "#939d88",
            depth: 0.04,
            points: "0,352 60,346 84,310 108,346 160,344 300,350 480,340 700,348 900,338 1120,346 1250,342 1276,304 1302,342 1340,340 1362,316 1384,340 1440,344 1440,520 0,520".into(),
        },
    ]
});

pub static GROUND: LazyLock<Vec<Layer>> = LazyLock::new(|| {
    vec![
        Layer { fill: "#3b4a3a", depth: 0.0, points: "0,348 1440,342 1440,520 0,520".into() },
        Layer { fill: "#2a3530", depth: 0.0, points: "0,486 1440,476 1440,520 0,520".into() },
        // Ground lit by the fire, in two flat steps.
        Layer { fill: "#485845", depth: 0.0, points: octagon(300.0, 68.0, FIRE.y) },
        Layer { fill: "#5a6a50", depth: 0.0, points: octagon(140.0, 30.0, FIRE.y) },
    ]
});

pub struct Stone {
    pub fill: &'static str,
    pub points: String,
}

pub static STONES: LazyLock<Vec<Stone>> = LazyLock::new(|| {
    [0.0, 52.0, 104.0, 156.0, 208.0, 260.0, 312.0_f64]
        .iter()
        .enumerate()
        .map(|(i, d)| {
            let r = (d * PI) / 180.0;
            let x = FIRE.x + 66.0 * r.cos();
            let y = FIRE.y + 6.0 + 14.0 * r.sin();

            Stone {
                fill: if i % 2 == 1 { "#6f7468" } else { "#585d53" },
                points: format!(
                    "{},{} {},{} {},{} {},{} {},{}",
                    js(x - 11.0),
                    js(y + 4.0),
                    js(x - 6.0),
                    js(y - 6.0),
                    js(x + 7.0),
                    js(y - 7.0),
                    js(x + 12.0),
                    js(y + 3.0),
                    js(x + 2.0),
                    js(y + 7.0)
                ),
            }
        })
        .collect()
});

pub const LOGS: [&str; 2] = ["668,418 768,404 772,413 672,427", "672,404 772,418 768,427 668,413"];

pub struct Flames {
    pub outer: &'static str,
    pub inner: &'static str,
    pub core: &'static str,
}

pub const FLAMES: Flames = Flames {
    outer: "680,414 694,352 712,380 722,300 742,370 756,340 762,414",
    inner: "698,414 709,372 722,392 730,338 746,414",
    core: "714,414 722,388 730,414",
};

/// The pairs of a `points` string as numbers.
pub fn parse_points(points: &str) -> Vec<(f64, f64)> {
    points
        .split(' ')
        .map(|pair| {
            let mut it = pair.split(',').map(|n| n.parse::<f64>().unwrap_or(0.0));

            (it.next().unwrap_or(0.0), it.next().unwrap_or(0.0))
        })
        .collect()
}

/// Places a figure polygon (points relative to the seat) at its seat, as absolute scene coordinates.
pub fn at_seat(points: &str, seat: &Seat) -> String {
    parse_points(points)
        .iter()
        .map(|(x, y)| format!("{},{}", to_fixed(seat.x + x * seat.scale_x, 1), to_fixed(seat.y + y * seat.scale_y, 1)))
        .collect::<Vec<_>>()
        .join(" ")
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn six_men_round_the_fire_and_the_front_place_free() {
        assert_eq!(SEATS.len(), 6);
        assert_eq!(seats_in_front().count() + seats_behind().count(), 6);
        assert!(SEATS.windows(2).all(|w| w[0].y <= w[1].y));
        assert_eq!(*FREE_SEAT, "754,468 744,474 720,477 696,474 686,468 696,462 720,459 744,462");
        assert_eq!(STARS[0], "120,66 124,70 120,74 116,70");
    }

    #[test]
    fn numbers_are_written_as_javascript_writes_them() {
        assert_eq!(to_fixed(12.25, 1), "12.3");
        assert_eq!(to_fixed(-0.04, 1), "-0.0");
        assert_eq!(to_fixed(-0.0, 1), "0.0");
        assert_eq!(to_fixed(2.5, 0), "3");
        assert_eq!(js(786.0), "786");
        assert_eq!(js(0.1 + 0.2), "0.30000000000000004");
    }
}

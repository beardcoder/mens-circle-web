//! The brand's colours have one source, `assets/styles/theme.css`: shared::brand holds
//! the same primitives and the mixed tones the mails use, and the mails and the
//! listmonk templates use no other colour.
use std::sync::LazyLock;

use mens_circle::shared::brand::{BRAND, MAIL};
use regex::Regex;

const ROOT: &str = env!("CARGO_MANIFEST_DIR");

static THEME: LazyLock<String> = LazyLock::new(|| std::fs::read_to_string(format!("{ROOT}/assets/styles/theme.css")).unwrap());
static HEX: LazyLock<Regex> = LazyLock::new(|| Regex::new(r"(?i)#[0-9a-f]{6}\b").unwrap());

/// The value of the first declaration of `name` (comments dropped, white space collapsed).
fn declaration(name: &str) -> String {
    let at = THEME.find(&format!("{name}:")).unwrap_or_else(|| panic!("{name} in theme.css")) + name.len() + 1;
    let mut depth = 0;
    let mut end = at;

    for (i, c) in THEME[at..].char_indices() {
        match c {
            '(' => depth += 1,
            ')' => depth -= 1,
            ';' if depth == 0 => {
                end = at + i;
                break;
            }
            _ => {}
        }
    }

    let value = Regex::new(r"(?s)/\*.*?\*/").unwrap().replace_all(&THEME[at..end], "");

    value.split_whitespace().collect::<Vec<_>>().join(" ")
}

/// The `--p-*` primitives on `:root`, in their order.
fn primitives() -> Vec<(String, String)> {
    Regex::new(r"--p-([a-z]+):\s*(#[0-9a-f]{6})\s*;").unwrap().captures_iter(&THEME).map(|c| (c[1].to_string(), c[2].to_string())).collect()
}

fn primitive(name: &str) -> String {
    primitives().into_iter().find(|(n, _)| n == name).map(|(_, v)| v).unwrap_or_else(|| panic!("--p-{name}"))
}

fn rgb(hex: &str) -> [i64; 3] {
    [1, 3, 5].map(|i| i64::from_str_radix(&hex[i..i + 2], 16).unwrap())
}

/// `color-mix(in srgb, a share%, b)` as hex: how the theme derives a tone from two primitives.
fn mix(a: &str, b: &str, share: i64) -> String {
    let (a, b) = (rgb(a), rgb(b));
    // JavaScript's Math.round: halves round up.
    let channel = |i: usize| ((a[i] * share + b[i] * (100 - share)) as f64 / 100.0 + 0.5).floor() as i64;

    format!("#{:02x}{:02x}{:02x}", channel(0), channel(1), channel(2))
}

/// One colour value: `var(--p-x)` or `color-mix(in srgb, var(--p-a) N%, var(--p-b))`.
fn resolve(value: &str) -> String {
    let var = Regex::new(r"^var\(--p-([a-z]+)\)$").unwrap();
    let mixed = Regex::new(r"^color-mix\(in srgb, var\(--p-([a-z]+)\) (\d+)%, var\(--p-([a-z]+)\)\)$").unwrap();

    if let Some(c) = var.captures(value) {
        return primitive(&c[1]);
    }

    let c = mixed.captures(value).unwrap_or_else(|| panic!("cannot resolve {value}"));

    mix(&primitive(&c[1]), &primitive(&c[3]), c[2].parse().unwrap())
}

/// A role's light and dark values: `light-dark(a, b)` parts at the comma outside any bracket.
fn role(name: &str) -> (String, String) {
    let value = declaration(&format!("--color-{name}"));
    let inner = value.strip_prefix("light-dark(").and_then(|v| v.strip_suffix(')')).unwrap_or_else(|| panic!("{name}: {value}"));
    let mut depth = 0;
    let comma = inner
        .char_indices()
        .find(|(_, c)| {
            match c {
                '(' => depth += 1,
                ')' => depth -= 1,
                _ => {}
            }

            *c == ',' && depth == 0
        })
        .map(|(i, _)| i)
        .unwrap();

    (resolve(inner[..comma].trim()), resolve(inner[comma + 1..].trim()))
}

#[test]
fn brand_rs_and_the_p_primitives_in_theme_css_name_the_same_colours() {
    let expected = [("paper", BRAND.paper), ("ink", BRAND.ink), ("char", BRAND.char), ("moss", BRAND.moss), ("accent", BRAND.accent)];
    let mut theme = primitives();
    let mut brand: Vec<(String, String)> = expected.iter().map(|(n, v)| (n.to_string(), v.to_string())).collect();

    theme.sort();
    brand.sort();
    assert_eq!(brand, theme);
}

#[test]
fn the_mixed_tones_of_the_mails_are_the_themes_roles() {
    assert_eq!(MAIL.muted, role("fg-muted").0);
    assert_eq!(MAIL.muted_on_ink, role("fg-muted").1);
    assert_eq!(MAIL.link, role("link").0);
    assert_eq!(MAIL.link_on_ink, role("link").1);
    // The theme's lines are mixed with `transparent`; a mail needs them solid on its ground.
    assert_eq!(MAIL.line, mix(BRAND.ink, BRAND.paper, 18));
    assert_eq!(MAIL.line_strong, mix(BRAND.ink, BRAND.paper, 32));
    assert_eq!(MAIL.line_on_ink, mix(BRAND.paper, BRAND.ink, 16));
}

#[test]
fn every_colour_in_the_mail_templates_is_a_brand_colour() {
    let known = [
        BRAND.paper,
        BRAND.ink,
        BRAND.char,
        BRAND.moss,
        BRAND.accent,
        MAIL.muted,
        MAIL.muted_on_ink,
        MAIL.link,
        MAIL.link_on_ink,
        MAIL.line,
        MAIL.line_strong,
        MAIL.line_on_ink,
    ];
    let mut files = 0;

    for (dir, ext) in [("listmonk-templates", "html"), ("src/mail", "rs")] {
        for entry in std::fs::read_dir(format!("{ROOT}/{dir}")).unwrap() {
            let path = entry.unwrap().path();

            if path.extension().and_then(|e| e.to_str()) != Some(ext) {
                continue;
            }

            files += 1;

            for hex in HEX.find_iter(&std::fs::read_to_string(&path).unwrap()) {
                assert!(
                    known.contains(&hex.as_str().to_lowercase().as_str()),
                    "{}: {} is not in shared/brand.rs",
                    path.display(),
                    hex.as_str()
                );
            }
        }
    }

    assert!(files >= 4);
}

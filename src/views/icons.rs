//! The icons of `assets/icons/`, drawn inline as astro-icon drew them: an `<svg>` of
//! 1em × 1em on the file's own `viewBox`, sized by its classes, `data-icon` naming it.
//! Each use renders the whole drawing (they are a few hundred bytes); no sprite.
use std::sync::LazyLock;

use maud::{Markup, PreEscaped};

use crate::shared::html::escape_html;

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum Icon {
    Arrow,
    Calendar,
    ChevronUp,
    Close,
    Menu,
    SocialEmail,
    SocialGoogle,
    SocialPhone,
    SocialWhatsapp,
    ThemeAuto,
    ThemeDark,
    ThemeLight,
}

const ALL: [(Icon, &str, &str); 12] = [
    (Icon::Arrow, "arrow", include_str!("../../assets/icons/arrow.svg")),
    (Icon::Calendar, "calendar", include_str!("../../assets/icons/calendar.svg")),
    (Icon::ChevronUp, "chevron-up", include_str!("../../assets/icons/chevron-up.svg")),
    (Icon::Close, "close", include_str!("../../assets/icons/close.svg")),
    (Icon::Menu, "menu", include_str!("../../assets/icons/menu.svg")),
    (Icon::SocialEmail, "social-email", include_str!("../../assets/icons/social-email.svg")),
    (Icon::SocialGoogle, "social-google", include_str!("../../assets/icons/social-google.svg")),
    (Icon::SocialPhone, "social-phone", include_str!("../../assets/icons/social-phone.svg")),
    (Icon::SocialWhatsapp, "social-whatsapp", include_str!("../../assets/icons/social-whatsapp.svg")),
    (Icon::ThemeAuto, "theme-auto", include_str!("../../assets/icons/theme-auto.svg")),
    (Icon::ThemeDark, "theme-dark", include_str!("../../assets/icons/theme-dark.svg")),
    (Icon::ThemeLight, "theme-light", include_str!("../../assets/icons/theme-light.svg")),
];

impl Icon {
    /// The file name without `.svg`, as `data-icon` shows it.
    pub fn name(self) -> &'static str {
        ALL.iter().find(|(icon, ..)| *icon == self).map(|(_, name, _)| *name).unwrap()
    }

    /// The icon by its file name ("arrow", "social-email"), if there is one.
    pub fn from_name(name: &str) -> Option<Icon> {
        ALL.iter().find(|(_, n, _)| *n == name).map(|(icon, ..)| *icon)
    }

    /// The contact icon of a `site.json` social link type ("email", "phone", …).
    pub fn social(kind: &str) -> Option<Icon> {
        Self::from_name(&format!("social-{kind}"))
    }
}

/// A file split into what the outer element carries and what it draws.
struct Drawing {
    view_box: String,
    /// The root's presentation attributes (fill, stroke, …), kept on the outer `<svg>`.
    paint: String,
    body: String,
}

fn parse(source: &str) -> Drawing {
    let open_end = source.find('>').expect("svg root");
    let root = &source[..open_end];
    let body = source[open_end + 1..].trim_end().strip_suffix("</svg>").expect("svg end");
    let mut view_box = String::new();
    let mut paint = String::new();
    let mut rest = root.trim_start_matches("<svg");

    // `name="value"` pairs of the root element.
    while let Some(eq) = rest.find("=\"") {
        let name = rest[..eq].trim();
        let after = &rest[eq + 2..];
        let end = after.find("\"").expect("attribute end");
        let value = &after[..end];

        match name {
            "viewBox" => view_box = value.to_string(),
            "xmlns" => {}
            _ => paint.push_str(&format!(" {name}=\"{value}\"")),
        }

        rest = &after[end + 1..];
    }

    let body = body.lines().map(str::trim).collect::<String>();

    Drawing { view_box, paint, body }
}

static DRAWINGS: LazyLock<Vec<(Icon, Drawing)>> = LazyLock::new(|| ALL.iter().map(|(icon, _, source)| (*icon, parse(source))).collect());

fn render(icon: Icon, class: &str, hidden: bool) -> Markup {
    let drawing = &DRAWINGS.iter().find(|(i, _)| *i == icon).unwrap().1;
    let aria = if hidden { " aria-hidden=\"true\"" } else { "" };

    PreEscaped(format!(
        "<svg width=\"1em\" height=\"1em\" viewBox=\"{}\"{}{aria} class=\"{}\" data-icon=\"{}\">{}</svg>",
        drawing.view_box,
        drawing.paint,
        escape_html(class),
        icon.name(),
        drawing.body
    ))
}

/// An icon beside text that says the same: hidden from assistive technology.
pub fn icon(icon: Icon, class: &str) -> Markup {
    render(icon, class, true)
}

/// An icon inside an element that is already hidden (`aria-hidden` on a parent).
pub fn icon_bare(icon: Icon, class: &str) -> Markup {
    render(icon, class, false)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn renders_inline_with_the_file_paint() {
        assert_eq!(
            icon(Icon::Menu, "size-5").into_string(),
            "<svg width=\"1em\" height=\"1em\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.8\" stroke-linecap=\"round\" aria-hidden=\"true\" class=\"size-5\" data-icon=\"menu\"><path d=\"M4 7h16M4 12h16M4 17h16\"/></svg>"
        );
        assert!(icon_bare(Icon::ChevronUp, "x").into_string().contains("<polyline points=\"18 15 12 9 6 15\"/></svg>"));
        assert!(!icon_bare(Icon::Arrow, "x").into_string().contains("aria-hidden"));
        assert_eq!(Icon::social("whatsapp"), Some(Icon::SocialWhatsapp));
        assert_eq!(Icon::social("fax"), None);

        for (icon, ..) in ALL {
            assert!(!DRAWINGS.iter().find(|(i, _)| *i == icon).unwrap().1.body.is_empty());
        }
    }
}

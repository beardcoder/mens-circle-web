//! The HTML of the site, as maud functions: recipes (`ui`), icons, the shared components,
//! the motifs (`brand`), the event summary, the head (`seo`), the header and footer
//! (`chrome`) and the public page shell (`layout`). Views get everything as arguments:
//! they never read the store or call a service. Classes are complete static strings in
//! the markup (Tailwind reads `src/views/`); scripts hook onto `data-*` attributes.
use serde_json::Value;

use crate::config::Config;

pub mod brand;
pub mod chrome;
pub mod components;
pub mod event_summary;
pub mod icons;
pub mod layout;
pub mod seo;
pub mod ui;

pub use chrome::{EventTime, HeaderAction};
pub use layout::layout;

/// Self-hosted analytics (Umami), when both its settings are given.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct Analytics {
    pub website_id: String,
    /// The endpoint's origin, where `script.js` is loaded from.
    pub origin: String,
}

/// What every page needs from the configuration, built once per request (or once).
#[derive(Debug, Clone)]
pub struct Site {
    /// The public origin (`APP_URL`), "https://mens-circle.de", without a trailing slash.
    pub url: String,
    pub analytics: Option<Analytics>,
}

impl Site {
    pub fn new(config: &Config) -> Self {
        Site {
            url: config.app_url.clone(),
            analytics: config.umami_origin().map(|origin| Analytics { website_id: config.umami_id.clone(), origin }),
        }
    }
}

/// One public page: its path and what its head says (SeoHead's props), plus the bar's
/// event date and action. Everything optional falls back as in the original: the site's
/// title and description, `website`, the default share image (1200 × 630), the open
/// robots directives.
#[derive(Debug, Clone, Default)]
pub struct Page {
    /// The request path ("/event/maennerkreis-open"): the canonical URL and the current link.
    pub path: String,
    /// The whole `<title>`; None is the site name and tagline.
    pub title: Option<String>,
    pub description: Option<String>,
    /// `og:type`; None is "website". "article" adds the `article:*` meta.
    pub og_type: Option<String>,
    /// Open Graph / social title. Falls back to `title` (then the site name).
    pub og_title: Option<String>,
    /// Open Graph / social description. Falls back to `description`.
    pub og_description: Option<String>,
    /// A path or URL; None is the default image.
    pub og_image: Option<String>,
    pub og_image_alt: Option<String>,
    /// Pixel size of `og_image`, only when actually known.
    pub og_image_size: Option<(u32, u32)>,
    /// Up to two labelled facts for `twitter:label1/data1` and `label2/data2`.
    pub social_details: Vec<(String, String)>,
    /// None is `seo::ROBOTS_DEFAULT`; the cancel page and the 404 use `seo::ROBOTS_NOINDEX`.
    pub robots: Option<String>,
    /// The page's own JSON-LD objects (Article, Event, BreadcrumbList, …), after the site's.
    pub schemas: Vec<Value>,
    /// ISO dates for an `og_type` "article" page.
    pub published_time: Option<String>,
    pub modified_time: Option<String>,
    /// The event's date in the bar once the page's title has scrolled under it.
    pub header_event_time: Option<EventTime>,
    /// The page's own action in place of the bar's "Termine".
    pub header_action: Option<HeaderAction>,
}

impl Page {
    /// A page with a path and a title; set the rest with struct update syntax.
    pub fn new(path: impl Into<String>, title: impl Into<String>) -> Self {
        Page { path: path.into(), title: Some(title.into()), ..Default::default() }
    }
}

#[cfg(test)]
mod tests {
    use std::fs;

    /// Tailwind's scanner pairs double quotes across the whole file: one lone quote (a
    /// char literal of it, even in a comment) turns the rest of the file inside out, and
    /// the arbitrary variants after it (`[&_a]:underline`) silently drop out of the CSS.
    #[test]
    fn views_never_hold_a_lone_double_quote_char() {
        // Spelled out by code point, or this file would hold one.
        let lone = format!("'{}'", char::from(34));
        let mut dirs = vec![std::path::PathBuf::from(concat!(env!("CARGO_MANIFEST_DIR"), "/src/views"))];

        while let Some(dir) = dirs.pop() {
            for path in fs::read_dir(dir).unwrap().flatten().map(|e| e.path()) {
                if path.is_dir() {
                    dirs.push(path);
                } else {
                    assert!(!fs::read_to_string(&path).unwrap().contains(&lone), "{} holds a lone double quote", path.display());
                }
            }
        }
    }
}

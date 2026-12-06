//! What a public page says about itself in its head: title, description, canonical URL,
//! the colour scheme, analytics when configured, Open Graph and Twitter cards, robots,
//! the icons and the site-wide structured data (plus the page's own).
use maud::{Markup, PreEscaped, html};
use serde_json::{Value, json};

use super::{Page, Site};
use crate::shared::site::site;

/// Canonical URL for a page, shared by the head and by pages that embed the same string
/// in structured data: the path on the public origin, trailing slashes dropped.
pub fn canonical_url(origin: &str, path: &str) -> String {
    let trimmed = path.trim_end_matches('/');
    let path = if trimmed.is_empty() { "/" } else { trimmed };

    absolute_url(origin, path)
}

/// `reference` resolved against the public origin (`new URL(reference, site).href`).
pub fn absolute_url(origin: &str, reference: &str) -> String {
    url::Url::parse(&format!("{origin}/"))
        .and_then(|base| base.join(reference))
        .map(|u| u.to_string())
        .unwrap_or_else(|_| format!("{origin}{reference}"))
}

/// `index, follow` alone leaves Google's preview limits at their defaults. The max-*
/// directives lift them, which is what allows a large image in Search.
pub const ROBOTS_DEFAULT: &str = "index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1";
/// The cancel page and the 404.
pub const ROBOTS_NOINDEX: &str = "noindex, nofollow";

/// `?v=` busts the share caches (a week here, longer at the platforms) when an image is redrawn.
const OG_DEFAULT: &str = "/images/og-default.png?v=14";

fn image_type(url: &str) -> Option<&'static str> {
    // From the path, not the href: a `?v=` cache token would read as the extension.
    let path = url::Url::parse(url).map(|u| u.path().to_string()).unwrap_or_default();

    match path.rsplit('.').next()?.to_ascii_lowercase().as_str() {
        "png" => Some("image/png"),
        "jpg" | "jpeg" => Some("image/jpeg"),
        "webp" => Some("image/webp"),
        "gif" => Some("image/gif"),
        "avif" => Some("image/avif"),
        _ => None,
    }
}

/// The site-wide structured data: the business, Markus and the website, each `@id`
/// defined once and referenced from the pages' own.
fn site_schemas(origin: &str) -> [Value; 3] {
    let s = site();
    let same_as: Vec<&str> =
        s.social_links.iter().filter(|l| !matches!(l.kind.as_str(), "email" | "phone" | "whatsapp")).map(|l| l.value.as_str()).collect();
    // The Google business profile is also the business's map.
    let google_profile = s.social_links.iter().find(|l| l.kind == "google").map(|l| l.value.as_str());

    // One `@id` for Markus, referenced from the business below and from the Article on
    // his page, so the three mentions tie together.
    let person = json!({
        "@context": "https://schema.org",
        "@type": "Person",
        "@id": format!("{origin}/#markus"),
        "name": "Markus Sommer",
        // What his own page says of him, nothing more.
        "description": format!("Markus Sommer ist in Niederbayern geboren und leitet den von ihm gegründeten Männerkreis im Raum {}.", s.geo.locality),
        "jobTitle": "Leiter des Männerkreises",
        "knowsAbout": ["Männerkreis", "Atemübungen", "Körperwahrnehmung"],
        "url": absolute_url(origin, "/warum-ich-den-maennerkreis-leite"),
        "image": absolute_url(origin, "/images/og-markus.png?v=13"),
        "worksFor": { "@id": format!("{origin}/#organization") },
    });

    let mut business = json!({
        "@context": "https://schema.org",
        "@type": "LocalBusiness",
        "@id": format!("{origin}/#organization"),
        "name": s.site_name,
        "description": s.description,
        "url": origin,
        // An ImageObject, not a bare URL: Google prefers explicit logo dimensions.
        "logo": { "@type": "ImageObject", "url": absolute_url(origin, "/images/logo-color.png"), "width": 512, "height": 512 },
        "image": absolute_url(origin, OG_DEFAULT),
        "email": s.contact_email,
        "telephone": s.contact_phone,
        "founder": { "@id": format!("{origin}/#markus") },
        "address": {
            "@type": "PostalAddress",
            "addressLocality": s.geo.locality,
            "addressRegion": s.geo.region,
            "postalCode": s.geo.postal_code,
            "addressCountry": s.geo.country,
        },
        "geo": { "@type": "GeoCoordinates", "latitude": s.geo.lat, "longitude": s.geo.lng },
        // The circle, and the places a search names: the evenings are held in and around
        // Straubing (Landkreis Straubing-Bogen), for men from Niederbayern.
        "areaServed": [
            {
                "@type": "GeoCircle",
                "geoMidpoint": { "@type": "GeoCoordinates", "latitude": s.geo.lat, "longitude": s.geo.lng },
                "geoRadius": 50000,
            },
            { "@type": "City", "name": s.geo.locality },
            { "@type": "AdministrativeArea", "name": "Landkreis Straubing-Bogen" },
            { "@type": "AdministrativeArea", "name": "Niederbayern" },
        ],
        "slogan": s.tagline,
    });
    let map = business.as_object_mut().unwrap();

    if let Some(profile) = google_profile {
        map.insert("hasMap".into(), profile.into());
    }

    map.insert("priceRange".into(), "€".into());

    if !same_as.is_empty() {
        map.insert("sameAs".into(), same_as.into());
    }

    let website = json!({
        "@context": "https://schema.org",
        "@type": "WebSite",
        "@id": format!("{origin}/#website"),
        "name": s.site_name,
        "url": origin,
        "description": s.description,
        "inLanguage": "de-DE",
        "publisher": { "@id": format!("{origin}/#organization") },
    });

    [business, person, website]
}

/// A JSON-LD script; `<` escaped so no text can close the script element.
pub fn json_ld(schema: &Value) -> Markup {
    html! { script type="application/ld+json" { (PreEscaped(schema.to_string().replace('<', "\\u003c"))) } }
}

/// The head of a public page from the viewport on (the layout writes `<meta charset>`
/// before it and the scripts, fonts and stylesheet after it).
pub fn seo_head(ctx: &Site, page: &Page) -> Markup {
    let s = site();
    let canonical = canonical_url(&ctx.url, &page.path);
    let full_title = page
        .title
        .clone()
        .unwrap_or_else(|| if s.tagline.is_empty() { s.site_name.clone() } else { format!("{} – {}", s.site_name, s.tagline) });
    let description = page.description.as_deref().unwrap_or(&s.description);
    let og_type = page.og_type.as_deref().unwrap_or("website");
    let social_title = page.og_title.as_deref().or(page.title.as_deref()).unwrap_or(&s.site_name);
    let social_description = page.og_description.as_deref().unwrap_or(description);
    let default_alt = format!("{}. Einer redet. Die anderen hören zu.", s.site_name);
    let image_alt = page.og_image_alt.as_deref().unwrap_or(&default_alt);
    // Declared dimensions must match the file, or a summary_large_image card gets downgraded to a small one.
    let image_url = absolute_url(&ctx.url, page.og_image.as_deref().unwrap_or(OG_DEFAULT));
    let image_size = if page.og_image.is_none() { Some((1200, 630)) } else { page.og_image_size };
    let robots = page.robots.as_deref().unwrap_or(ROBOTS_DEFAULT);
    let article = og_type == "article";

    html! {
        meta name="viewport" content="width=device-width, initial-scale=1.0, viewport-fit=cover";
        title { (full_title) }
        meta name="title" content=(full_title);
        meta name="description" content=(description);
        meta name="author" content="Markus Sommer";
        link rel="canonical" href=(canonical);
        link rel="alternate" hreflang="de" href=(canonical);
        link rel="alternate" hreflang="x-default" href=(canonical);
        // The browser chrome follows the system; a pinned mode overrides both (mode-toggle.js).
        meta name="theme-color" media="(prefers-color-scheme: light)" content=(s.theme_color);
        meta name="theme-color" media="(prefers-color-scheme: dark)" content=(s.theme_color_dark);
        meta name="color-scheme" content="light dark";
        meta name="msapplication-TileColor" content=(s.theme_color);
        // Umami, self-hosted: loaded only when both values are configured (a fork or a
        // staging server without them sends nothing anywhere); web/security.rs adds the
        // same origin to the CSP.
        @if let Some(analytics) = &ctx.analytics {
            link rel="preconnect" href=(analytics.origin) crossorigin;
            script async src=(format!("{}/script.js", analytics.origin)) data-website-id=(analytics.website_id) data-performance="true" {}
        }
        (PreEscaped("<!-- Open Graph -->"))
        meta property="og:type" content=(og_type);
        meta property="og:url" content=(canonical);
        meta property="og:title" content=(social_title);
        meta property="og:description" content=(social_description);
        meta property="og:image" content=(image_url);
        // Legacy, and Facebook still reads it: some of its pipeline prefers the
        // explicitly-secure URL over og:image when the two differ. Ours never do.
        meta property="og:image:secure_url" content=(image_url);
        @if let Some(mime) = image_type(&image_url) { meta property="og:image:type" content=(mime); }
        @if let Some((width, height)) = image_size {
            meta property="og:image:width" content=(width);
            meta property="og:image:height" content=(height);
        }
        meta property="og:image:alt" content=(image_alt);
        meta property="og:locale" content="de_DE";
        meta property="og:site_name" content=(s.site_name);
        @if article {
            @if let Some(time) = &page.published_time { meta property="article:published_time" content=(time); }
            @if let Some(time) = &page.modified_time { meta property="article:modified_time" content=(time); }
            meta property="article:author" content="Markus Sommer";
        }
        (PreEscaped("<!-- Twitter -->"))
        meta name="twitter:card" content="summary_large_image";
        meta name="twitter:url" content=(canonical);
        meta name="twitter:title" content=(social_title);
        meta name="twitter:description" content=(social_description);
        meta name="twitter:image" content=(image_url);
        meta name="twitter:image:alt" content=(image_alt);
        @for (index, (label, value)) in page.social_details.iter().take(2).enumerate() {
            meta name=(format!("twitter:label{}", index + 1)) content=(label);
            meta name=(format!("twitter:data{}", index + 1)) content=(value);
        }
        (PreEscaped("<!-- Robots -->"))
        meta name="robots" content=(robots);
        meta name="googlebot" content=(robots);
        (PreEscaped("<!-- Favicon -->"))
        link rel="icon" type="image/svg+xml" href="/favicon.svg";
        link rel="icon" type="image/png" sizes="32x32" href="/favicon-32x32.png";
        link rel="icon" type="image/png" sizes="16x16" href="/favicon-16x16.png";
        link rel="apple-touch-icon" sizes="180x180" href="/favicon-180x180.png";
        link rel="manifest" href="/manifest.webmanifest";
        (PreEscaped("<!-- Structured data; `<` escaped so no text can close the script element. -->"))
        @for schema in site_schemas(&ctx.url).iter().chain(&page.schemas) { (json_ld(schema)) }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn canonical_urls() {
        assert_eq!(canonical_url("https://mens-circle.de", "/"), "https://mens-circle.de/");
        assert_eq!(canonical_url("https://mens-circle.de", "/impressum/"), "https://mens-circle.de/impressum");
        assert_eq!(canonical_url("https://mens-circle.de", "/event/a"), "https://mens-circle.de/event/a");
        assert_eq!(
            absolute_url("https://mens-circle.de", "/images/og-default.png?v=14"),
            "https://mens-circle.de/images/og-default.png?v=14"
        );
        assert_eq!(absolute_url("https://mens-circle.de", "https://cdn.example/x.png"), "https://cdn.example/x.png");
        assert_eq!(image_type("https://a.de/x.PNG?v=3"), Some("image/png"));
    }

    #[test]
    fn json_ld_escapes_and_keeps_key_order() {
        let html = json_ld(&json!({ "@context": "https://schema.org", "name": "</script>" })).into_string();

        assert_eq!(
            html,
            "<script type=\"application/ld+json\">{\"@context\":\"https://schema.org\",\"name\":\"\\u003c/script>\"}</script>"
        );
    }

    #[test]
    fn site_schemas_match_the_astro_output() {
        let [business, person, website] = site_schemas("https://mens-circle.de");

        assert_eq!(
            website.to_string(),
            r#"{"@context":"https://schema.org","@type":"WebSite","@id":"https://mens-circle.de/#website","name":"Männerkreis Niederbayern","url":"https://mens-circle.de","description":"Regelmäßige Treffen für Männer im Raum Straubing in Niederbayern. Wir sprechen darüber, was uns gerade beschäftigt, und hören einander zu.","inLanguage":"de-DE","publisher":{"@id":"https://mens-circle.de/#organization"}}"#
        );
        assert!(person.to_string().ends_with(
            r#""image":"https://mens-circle.de/images/og-markus.png?v=13","worksFor":{"@id":"https://mens-circle.de/#organization"}}"#
        ));
        assert!(business.to_string().ends_with(r#""slogan":"Gespräche unter Männern im Raum Straubing","hasMap":"https://maps.google.com/?cid=16952958160248463162","priceRange":"€","sameAs":["https://maps.google.com/?cid=16952958160248463162"]}"#));
    }
}

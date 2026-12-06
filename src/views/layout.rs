//! The public page shell: the head (what the page says about itself, the inline scripts
//! that must run before the first paint, both faces, the stylesheet), the skip link, the
//! scroll line, the header, the page's `<main>`, the way back to the top and the footer.
use maud::{DOCTYPE, Markup, PreEscaped, html};

use super::chrome::{back_to_top, footer, header};
use super::seo::seo_head;
use super::{Page, Site};
use crate::web::assets;

/// The faces, as the Astro `<Font>` component declared them: the variable woff2, never
/// swapped in late (`optional`), with a metric-matched local fallback so the first frame
/// already has the final line lengths. Both are in the first viewport and preloaded.
fn font_faces() -> Markup {
    let display = assets::url("fonts/big-shoulders-display.woff2");
    let sans = assets::url("fonts/public-sans.woff2");

    html! {
        style {
            (PreEscaped(format!(
                r#"@font-face{{font-family:"Big Shoulders Display-809ef60fe73a93d9";src:url("{display}") format("woff2");font-display:optional;font-weight:100 900;font-style:normal;}}@font-face{{font-family:"Big Shoulders Display-809ef60fe73a93d9 fallback: Arial";src:local("Arial");font-display:swap;font-weight:100 900;font-style:normal;size-adjust:53.9479%;ascent-override:182.3983%;descent-override:39.4826%;line-gap-override:0%;}}:root{{--font-big-shoulders:"Big Shoulders Display-809ef60fe73a93d9","Big Shoulders Display-809ef60fe73a93d9 fallback: Arial","Arial Narrow",sans-serif;}}"#
            )))
        }
        link rel="preload" href=(display) as="font" type="font/woff2" crossorigin;
        style {
            (PreEscaped(format!(
                r#"@font-face{{font-family:"Public Sans-9115353c06803c72";src:url("{sans}") format("woff2");font-display:optional;font-weight:100 900;font-style:normal;}}@font-face{{font-family:"Public Sans-9115353c06803c72 fallback: Arial";src:local("Arial");font-display:swap;font-weight:100 900;font-style:normal;size-adjust:102.1757%;ascent-override:92.9771%;descent-override:22.0209%;line-gap-override:0%;}}:root{{--font-public-sans:"Public Sans-9115353c06803c72","Public Sans-9115353c06803c72 fallback: Arial",system-ui,-apple-system,"Segoe UI",sans-serif;}}"#
            )))
        }
        link rel="preload" href=(sans) as="font" type="font/woff2" crossorigin;
    }
}

/// A whole public page around `content` (the sections of the page, rendered into `<main>`).
pub fn layout(ctx: &Site, page: &Page, content: Markup) -> Markup {
    html! {
        (DOCTYPE)
        html lang="de" dir="ltr" {
            head {
                meta charset="UTF-8";
                // Viewport and title first, then the scripts that must run before the first
                // paint. The CSP admits the inline scripts by the hashes of these exact strings.
                (seo_head(ctx, page))
                script { (PreEscaped(assets::BOOT_SCRIPT)) }
                (font_faces())
                script { (PreEscaped(assets::FONT_SCRIPT)) }
                script type="speculationrules" { (PreEscaped(assets::SPECULATION_RULES.as_str())) }
                link rel="stylesheet" href=(assets::url("site.css"));
            }
            body {
                // Top sentinel: a static, in-flow target at position 0 for scroll-to-top; it
                // takes the focus there, so the next Tab starts at the top (back-to-top.js).
                span id="top" tabindex="-1" {}
                a href="#main" class="fixed -top-full left-4 z-50 bg-fg px-5 py-3 text-base font-bold text-surface transition-[top] duration-180 focus:top-2 print:hidden" {
                    "Zum Inhalt springen"
                }
                // An ember line at the left edge that grows with the scroll (global.css, "Motion: scroll").
                div data-scroll-line aria-hidden="true" class="pointer-events-none fixed inset-y-0 left-0 z-20 w-[5px] origin-top scale-y-0 bg-accent print:hidden" {}
                (header(&page.path, page.header_event_time.as_ref(), page.header_action.as_ref()))
                main id="main" tabindex="-1" {
                    (content)
                    (back_to_top())
                }
                (footer())
            }
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::config::Config;

    fn render(page: &Page) -> String {
        layout(&Site::new(&Config::for_tests()), page, html! { p { "Inhalt" } }).into_string()
    }

    #[test]
    fn head_carries_the_inline_scripts_byte_exact() {
        let html = render(&Page::new("/impressum", "Impressum | Männerkreis Niederbayern"));

        assert!(html.starts_with("<!DOCTYPE html><html lang=\"de\" dir=\"ltr\"><head><meta charset=\"UTF-8\"><meta name=\"viewport\""));
        assert!(html.contains(&format!("<script>{}</script>", assets::BOOT_SCRIPT)));
        assert!(html.contains(&format!("<script>{}</script>", assets::FONT_SCRIPT)));
        assert!(html.contains(&format!("<script type=\"speculationrules\">{}</script>", *assets::SPECULATION_RULES)));
        assert!(html.contains(&format!("<link rel=\"stylesheet\" href=\"{}\">", assets::url("site.css"))));
        assert!(html.contains(&format!("src:url(\"{}\") format(\"woff2\")", assets::url("fonts/public-sans.woff2"))));
    }

    #[test]
    fn canonical_title_and_shell() {
        let html = render(&Page::new("/impressum/", "Impressum | Männerkreis Niederbayern"));

        assert!(html.contains("<title>Impressum | Männerkreis Niederbayern</title>"));
        assert!(html.contains("<link rel=\"canonical\" href=\"https://mens-circle.de/impressum\">"));
        assert!(html.contains("<meta property=\"og:image:width\" content=\"1200\">"));
        assert!(html.contains("<main id=\"main\" tabindex=\"-1\"><p>Inhalt</p><span data-top-sentinel"));
        assert!(html.contains(&format!("<script type=\"module\" src=\"{}\"></script>", assets::url("scripts/header.js"))));
        assert!(html.ends_with("</footer></body></html>"));
        assert!(!html.contains("script.js"), "no analytics without its settings");
    }

    #[test]
    fn analytics_and_noindex() {
        let mut config = Config::for_tests();

        config.umami_id = "abc".into();
        config.umami_endpoint = "https://stats.example.org/api/send".into();

        let page = Page { robots: Some(super::super::seo::ROBOTS_NOINDEX.into()), ..Page::new("/x", "X") };
        let html = layout(&Site::new(&config), &page, html! {}).into_string();

        assert!(html.contains(
            "<link rel=\"preconnect\" href=\"https://stats.example.org\" crossorigin><script async src=\"https://stats.example.org/script.js\" data-website-id=\"abc\" data-performance=\"true\"></script>"
        ));
        assert!(html.contains("<meta name=\"robots\" content=\"noindex, nofollow\">"));
    }
}

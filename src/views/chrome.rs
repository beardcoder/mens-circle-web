//! What frames every public page: the header with the phone menu, the footer, the
//! display option and the way back to the top. Their browser behaviour is in
//! `assets/scripts/{header,mode-toggle,back-to-top}.js`.
use maud::{Markup, PreEscaped, html};

use super::brand::lockup;
use super::components::container;
use super::icons::{Icon, icon};
use super::ui::{self, ButtonSize, ButtonVariant, cx};
use crate::shared::site::{navigation, site};
use crate::web::assets;

/// The date of the event a page shows, for the bar once its title has scrolled under it.
#[derive(Debug, Clone)]
pub struct EventTime {
    /// ISO day for `<time>`.
    pub day: String,
    /// "16.12.2026"
    pub date: String,
    /// "19:00–21:30 Uhr", or empty.
    pub hours: String,
}

/// A page's own action in place of the bar's ("Anmelden" on an open evening).
#[derive(Debug, Clone)]
pub struct HeaderAction {
    pub href: String,
    pub label: String,
}

/// `url` is the page at `path` (a link to a place on a page never is); every event page counts as `/event`.
fn is_current_page(path: &str, url: &str) -> bool {
    if url.contains('#') {
        return false;
    }

    let target = url.split('?').next().unwrap_or(url);

    path == target || (target == "/event" && path.starts_with("/event/"))
}

/// A line slides in under a link from its start edge on hover and focus.
const LINK_CLASS: &str = "inline-flex min-h-12 items-center px-3 text-base font-semibold underline-offset-[0.2em] hover:underline hover:decoration-2 aria-[current=page]:underline aria-[current=page]:decoration-accent aria-[current=page]:decoration-[3px]";

/// The bar, 72px: the word mark on the left; from `nav` (1100px) the content links and
/// the one filled action on the right, below that the action and a menu button. It
/// stands on the page's stone with a thick rule under it. The phone menu is a native
/// modal `<dialog>`: Escape closes it, the focus returns to the button. Opening focuses
/// the dialog itself, not its first link, so no ring lands on the mark; Tab moves on
/// from there. `path` is the page's, for `aria-current`.
pub fn header(path: &str, event_time: Option<&EventTime>, action: Option<&HeaderAction>) -> Markup {
    let s = site();
    let nav = navigation();
    let links = &nav.header.links;
    let (cta_url, cta_label, cta_target) = match action {
        Some(a) => (a.href.as_str(), a.label.as_str(), Some("event-registration")),
        None => (nav.header.cta.url.as_str(), nav.header.cta.label.as_str(), nav.header.cta.umami_target.as_deref()),
    };
    let current = |url: &str| is_current_page(path, url).then_some("page");
    // The word mark keeps its first word on narrow phones, a little earlier beside an
    // event's longer action; on other phones it stands on two lines, in the bar and in
    // the open menu alike.
    let region = if action.is_some() { "max-[30rem]:sr-only max-sm:block" } else { "max-[24rem]:sr-only max-sm:block" };
    let (name, rest) = s.site_name.split_once(' ').unwrap_or((&s.site_name, ""));
    let word_mark = html! { (name) span class=(region) { " " (rest) } };
    let square_button = "inline-flex min-h-11 items-center justify-center gap-2 border-2 border-current px-4 text-base font-bold transition-colors duration-150 ease-out hover:bg-fg hover:text-surface";

    html! {
        // The opaque ground keeps scrolled titles from showing through the word mark.
        header id="header" data-site-header class="group/header fixed inset-x-0 top-0 z-40 h-header text-fg print:hidden before:pointer-events-none before:absolute before:inset-0 before:-z-10 before:border-b-2 before:border-line-bold before:bg-ground" {
            (container("flex h-full items-center gap-2 sm:gap-4 max-sm:group-data-[event-visible]/header:px-3", html! {
                a href="/" aria-label=(format!("{} – Startseite", s.site_name)) class="flex min-h-11 min-w-0 items-center font-display text-[1.35rem] leading-none font-extrabold md:text-[1.6rem]" {
                    span class="max-lg:group-data-[event-visible]/header:hidden" { (word_mark) }
                }
                @if let Some(time) = event_time {
                    div class="hidden min-w-0 text-xs leading-tight max-lg:group-data-[event-visible]/header:grid" {
                        time datetime=(time.day) class="font-semibold tabular-nums" { (time.date) }
                        @if !time.hours.is_empty() { span class="whitespace-nowrap text-fg-muted tabular-nums" { (time.hours) } }
                    }
                }
                nav aria-label="Hauptnavigation" class="ml-auto max-nav:hidden" {
                    ul role="list" class="flex items-center gap-1" {
                        @for link in links {
                            li {
                                a href=(link.url) aria-current=[current(&link.url)] data-nav-link data-umami-event="nav-click" data-umami-event-target=[link.umami_target.as_deref()] class=(LINK_CLASS) {
                                    (link.label)
                                }
                            }
                        }
                    }
                }
                a href=(cta_url) aria-current=[current(cta_url)] data-umami-event="cta-click" data-umami-event-location="header" data-umami-event-target=[cta_target]
                    class=(cx(&[&ui::button_class(ButtonVariant::Primary, ButtonSize::Sm, false), "max-nav:ml-auto"])) {
                    (cta_label)
                }
                button type="button" data-nav-open aria-controls="nav" aria-haspopup="dialog" aria-expanded="false" class=(cx(&[square_button, "nav:hidden max-sm:size-11 max-sm:p-0"])) {
                    (icon(Icon::Menu, "size-5"))
                    span class="max-sm:sr-only" { "Menü" }
                }
            }))
            noscript {
                (PreEscaped(NOSCRIPT_STYLE))
                nav aria-label="Seitennavigation" class="border-b border-line bg-ground px-gutter py-2 text-fg nav:hidden" {
                    ul role="list" class="flex gap-4 overflow-x-auto" {
                        @for link in links {
                            li class="shrink-0" { a href=(link.url) class="inline-flex min-h-11 items-center text-base underline underline-offset-4" { (link.label) } }
                        }
                    }
                }
            }
            // The phone menu: the content links, the action, then the display option. It
            // opens as a circle from the menu button (`--nav-origin`, set by header.js) and
            // its links rise in; under reduced motion it fades.
            dialog id="nav" aria-label="Menü" tabindex="-1" class="group/menu surface-dark m-0 h-dvh max-h-none w-full max-w-none overflow-y-auto overscroll-contain p-0 outline-none backdrop:bg-transparent nav:hidden [--nav-origin:100%_0] motion-safe:[clip-path:circle(0_at_var(--nav-origin))] motion-safe:transition-[clip-path,display,overlay] motion-safe:transition-discrete motion-safe:duration-[560ms] motion-safe:ease-in-out motion-safe:open:[clip-path:circle(150vmax_at_var(--nav-origin))] motion-safe:starting:open:[clip-path:circle(0_at_var(--nav-origin))] motion-reduce:opacity-0 motion-reduce:transition-[opacity,display,overlay] motion-reduce:transition-discrete motion-reduce:open:opacity-100 motion-reduce:starting:open:opacity-0" {
                // The line sits on a pseudo-element: a border would take a pixel from the bar's
                // height and lift the mark and the word mark by half of it as the menu opens.
                (container("relative flex h-header items-center gap-4 after:pointer-events-none after:absolute after:inset-x-0 after:bottom-0 after:border-b-2 after:border-line-bold", html! {
                    // The bar's own sizes and lines: the word mark must not change as the menu
                    // opens over it. One span, as in the bar: two flex items would lose the
                    // space between the words and never wrap.
                    a href="/" class="flex min-h-11 min-w-0 items-center font-display text-[1.35rem] leading-none font-extrabold md:text-[1.6rem]" data-nav-link {
                        span { (word_mark) }
                    }
                    button type="button" data-nav-close class=(cx(&[square_button, "ml-auto"])) {
                        (icon(Icon::Close, "size-5"))
                        span { "Schließen" }
                    }
                }))
                (container("grid gap-8 py-8", html! {
                    nav aria-label="Hauptnavigation" {
                        ul role="list" class="grid border-t-2 border-line-bold" {
                            @for (i, link) in links.iter().enumerate() {
                                li class="border-b-2 border-line-bold" style=(format!("--i: {i}")) {
                                    a href=(link.url) aria-current=[current(&link.url)] data-nav-link data-umami-event="nav-click" data-umami-event-target=[link.umami_target.as_deref()]
                                        class="group/link flex min-h-16 items-center justify-between font-display text-sub font-extrabold transition-colors duration-180 hover:text-accent group-open/menu:animate-rise group-open/menu:[animation-delay:calc(180ms+var(--i)*60ms)] aria-[current=page]:text-accent" {
                                        (link.label)
                                        (icon(Icon::Arrow, "size-5 text-accent transition-transform duration-180 group-hover/link:translate-x-1"))
                                    }
                                }
                            }
                        }
                    }
                    a href=(cta_url) aria-current=[current(cta_url)] data-nav-link data-umami-event="cta-click" data-umami-event-location="menu"
                        class=(ui::button_class(ButtonVariant::Primary, ButtonSize::Lg, true)) {
                        (cta_label)
                    }
                    (mode_toggle("justify-self-start"))
                }))
            }
        }
        script type="module" src=(assets::url("scripts/header.js")) {}
    }
}

/// Without JavaScript the menu button cannot open anything: the links stand in a row under the bar instead.
const NOSCRIPT_STYLE: &str = "<style>#header{background:var(--color-ground);color:var(--color-fg)}[data-nav-open]{display:none}@media (width < 68.75rem){body{padding-top:3.25rem}html{scroll-padding-top:9.25rem}}</style>";

/// The one display option: Auto (the system's setting), Hell or Dunkel, as three quiet
/// pressed-state buttons. It sits in the footer and, on phones, at the end of the menu;
/// its script keeps every instance in sync. Hidden until the script runs, so nothing
/// without it looks clickable. Each instance names the script; the browser runs a module once.
pub fn mode_toggle(class: &str) -> Markup {
    const OPTIONS: [(&str, &str, Icon, &str); 3] = [
        ("auto", "Auto", Icon::ThemeAuto, "Wie das System"),
        ("light", "Hell", Icon::ThemeLight, "Immer hell"),
        ("dark", "Dunkel", Icon::ThemeDark, "Immer dunkel"),
    ];

    html! {
        div role="group" aria-label="Darstellung" data-mode-picker hidden class=(cx(&["flex w-fit items-center border-2 border-current text-base", class])) {
            @for (mode, label, glyph, title) in OPTIONS {
                button type="button" data-mode-option=(mode) aria-pressed=(if mode == "auto" { "true" } else { "false" }) title=(title)
                    class="inline-flex min-h-11 items-center gap-1.5 px-3 font-semibold text-fg transition-colors duration-150 ease-out hover:bg-fg/10 aria-pressed:bg-fg aria-pressed:text-surface" {
                    (icon(glyph, "size-4"))
                    (label)
                }
            }
        }
        script type="module" src=(assets::url("scripts/mode-toggle.js")) {}
    }
}

/// Four fifths of a screen down the page: once it has scrolled past, the link shows.
/// Desktop only: on phones the bottom bar is enough, and a tap on the status bar
/// scrolls to the top. Rendered inside `<main>`: fixed to the corner, but inside a
/// landmark, on the page's own colours.
pub fn back_to_top() -> Markup {
    html! {
        span data-top-sentinel aria-hidden="true" class="pointer-events-none absolute top-[80svh] left-0 size-px" {}
        a href="#top" data-scroll-top aria-label="Nach oben scrollen" title="Nach oben"
            class="invisible fixed right-4 bottom-4 z-30 grid size-12 place-items-center cut bg-accent text-on-accent opacity-0 transition-[background-color,translate,scale,opacity,visibility] duration-180 data-[visible]:visible data-[visible]:opacity-100 hover:-translate-y-0.5 hover:bg-accent-strong active:scale-95 motion-reduce:hover:translate-y-0 print:hidden max-lg:hidden lg:right-6 lg:bottom-6" {
            (icon(Icon::ChevronUp, "size-4.5"))
        }
        script type="module" src=(assets::url("scripts/back-to-top.js")) {}
    }
}

const FOOTER_LINK: &str = "inline-flex min-h-11 items-center gap-3 text-base text-fg hover:underline";

/// The compact footer on the dark ground, the same on every page: the word mark with one
/// line about the circle, the navigation, the contact, then the legal links and the
/// display option. No invitation of its own: a page that ends on one sets it itself. A
/// line at its top parts it from a last band on the same dark ground; after a lighter
/// ground the edge itself parts them. Bottom space keeps the last row clear of the
/// fixed back-to-top button.
pub fn footer() -> Markup {
    let s = site();
    let nav = navigation();

    html! {
        footer id="footer" class="surface-dark relative overflow-clip pb-24 print:hidden" {
            (container("relative", html! {
                div class="grid gap-x-grid gap-y-10 border-t border-line pt-band pb-group sm:grid-cols-2 lg:grid-cols-12" {
                    div class="max-w-[38ch] sm:col-span-2 lg:col-span-5" {
                        a href="/" class="mb-4 inline-flex min-h-11 items-center text-sub" { (lockup("")) }
                        p class="text-base text-fg-muted" { (s.footer_description) }
                    }
                    nav aria-label="Fußnavigation" class="lg:col-span-3 lg:col-start-7" {
                        h2 class="mb-2 font-bold" { "Seiten" }
                        ul role="list" class="grid grid-cols-2 gap-x-5 sm:grid-cols-1" {
                            @for item in &nav.footer_primary {
                                li { a href=(item.url) class=(FOOTER_LINK) data-umami-event="footer-link" { (item.label) } }
                            }
                        }
                    }
                    div class="lg:col-span-3 lg:col-start-10" {
                        h2 class="mb-2 font-bold" { "Kontakt" }
                        ul role="list" {
                            // `mailto:` and `tel:` stay in place; external profiles open in a new
                            // tab, announced as part of the accessible name.
                            @for link in &s.social_links {
                                @let internal = matches!(link.kind.as_str(), "email" | "phone");
                                @let href = match link.kind.as_str() {
                                    "email" => format!("mailto:{}", link.value),
                                    "phone" => format!("tel:{}", link.value),
                                    _ => link.value.clone(),
                                };
                                @let text = match link.kind.as_str() {
                                    "email" => &s.contact_email,
                                    "phone" => &s.contact_phone,
                                    _ => &link.label,
                                };
                                li {
                                    a href=(href) target=[(!internal).then_some("_blank")] rel=[(!internal).then_some("noopener noreferrer")]
                                        data-umami-event="social-click" data-umami-event-platform=(link.kind) class=(FOOTER_LINK) {
                                        @if let Some(glyph) = Icon::social(&link.kind) { (icon(glyph, "size-4.5 shrink-0 text-fg-muted")) }
                                        span {
                                            (text)
                                            @if !internal { span class="sr-only" { " (öffnet in neuem Tab)" } }
                                        }
                                    }
                                }
                            }
                            @for item in &nav.footer_contact {
                                li {
                                    a href=(item.url) class=(FOOTER_LINK) data-umami-event="footer-link" {
                                        (icon(Icon::Calendar, "size-4.5 shrink-0 text-fg-muted"))
                                        (item.label)
                                    }
                                }
                            }
                        }
                    }
                }
                div class="flex flex-wrap items-center justify-between gap-x-6 gap-y-2 border-t border-line pt-6" {
                    p class="text-sm text-fg-muted" { (s.footer_text) }
                    div class="flex flex-wrap items-center gap-x-6" {
                        nav aria-label="Rechtliches" class="flex flex-wrap gap-x-6" {
                            @for item in &nav.footer_legal {
                                a href=(item.url) data-umami-event="footer-link" class="inline-flex min-h-11 items-center text-base text-fg-muted underline hover:text-fg" { (item.label) }
                            }
                        }
                        (mode_toggle(""))
                    }
                }
            }))
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn current_page() {
        assert!(is_current_page("/event", "/event"));
        assert!(is_current_page("/event/maennerkreis-open", "/event"));
        assert!(!is_current_page("/", "/#abend"));
        assert!(!is_current_page("/event/a", "#anmeldung"));
        assert!(is_current_page("/warum-ich-den-maennerkreis-leite", "/warum-ich-den-maennerkreis-leite"));
    }

    #[test]
    fn header_marks_the_current_page_and_takes_a_page_action() {
        let action = HeaderAction { href: "#anmeldung".into(), label: "Anmelden".into() };
        let html = header("/event/x", None, Some(&action)).into_string();

        assert!(html.contains("<span class=\"max-[30rem]:sr-only max-sm:block\"> Niederbayern</span>"));
        assert!(html.contains("<a href=\"#anmeldung\" data-umami-event=\"cta-click\" data-umami-event-location=\"header\" data-umami-event-target=\"event-registration\""));
        assert!(!html.contains("aria-current"), "no nav link is /event");

        let html = header("/warum-ich-den-maennerkreis-leite", None, None).into_string();

        assert_eq!(html.matches("aria-current=\"page\"").count(), 2, "bar and menu");
        assert!(html.contains(
            "<a href=\"/event\" data-umami-event=\"cta-click\" data-umami-event-location=\"header\" data-umami-event-target=\"termine\""
        ));
    }

    #[test]
    fn footer_contact_links() {
        let html = footer().into_string();

        assert!(
            html.contains("<a href=\"mailto:hallo@mens-circle.de\" data-umami-event=\"social-click\" data-umami-event-platform=\"email\"")
        );
        assert!(html.contains(
            "target=\"_blank\" rel=\"noopener noreferrer\" data-umami-event=\"social-click\" data-umami-event-platform=\"whatsapp\""
        ));
        assert!(html.contains("<span>WhatsApp-Gruppe<span class=\"sr-only\"> (öffnet in neuem Tab)</span></span>"));
        assert!(html.contains("data-icon=\"calendar\""));
    }
}

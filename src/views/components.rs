//! The shared building blocks of every page: buttons, links, the page's width, sections
//! and their heads, fields, running text, link rows, the FAQ, the form status line, the
//! honeypot and the opening of a sub-page. Each is a function returning `Markup`;
//! slots are `Markup` arguments; many optional props make a struct with `Default`.
use maud::{Markup, PreEscaped, Render, html};

use super::icons::{Icon, icon, icon_bare};
use super::ui::{self, ButtonSize, ButtonVariant, cx};
use crate::shared::html::escape_html;
use crate::shared::words::{after_words, split_text};

/// Extra attributes for an element, in order: `("target", "_blank")`; an empty value
/// renders the bare name (`("data-enter", "")` → `data-enter`).
pub type Attrs<'a> = &'a [(&'a str, &'a str)];

fn push_attr(out: &mut String, name: &str, value: &str) {
    debug_assert!(!name.is_empty() && name.chars().all(|c| c.is_ascii_alphanumeric() || matches!(c, '-' | '_' | ':')), "attribute {name}");
    out.push(' ');
    out.push_str(name);

    // Double quotes only in pairs, inside string literals: a lone one (a char literal)
    // makes Tailwind's scanner read the rest of the file inside out, and it then misses
    // the arbitrary variants (`[&_a]:…`).
    if !value.is_empty() {
        out.push_str(&format!("=\"{}\"", escape_html(value)));
    }
}

/// An element with fixed attributes (`None` skips one) followed by the caller's own.
pub(crate) fn element(name: &str, fixed: &[(&str, Option<&str>)], extra: Attrs, content: Markup) -> Markup {
    let mut open = format!("<{name}");

    for (attr, value) in fixed {
        if let Some(value) = value {
            push_attr(&mut open, attr, value);
        }
    }

    for (attr, value) in extra {
        push_attr(&mut open, attr, value);
    }

    open.push('>');

    html! { (PreEscaped(open)) (content) (PreEscaped(format!("</{name}>"))) }
}

#[derive(Debug, Clone, Copy, Default, PartialEq, Eq)]
pub enum ButtonType {
    #[default]
    Button,
    Submit,
}

/// A link styled as a button when it has an `href`, a real `<button>` otherwise.
#[derive(Debug, Clone, Default)]
pub struct Button<'a> {
    pub href: Option<&'a str>,
    pub variant: ButtonVariant,
    pub size: ButtonSize,
    /// Full width.
    pub block: bool,
    /// An arrow after the label.
    pub decorate: bool,
    /// `type` of a `<button>`; ignored with `href`.
    pub kind: ButtonType,
    pub class: &'a str,
    /// Any further attributes: `target`, `rel`, `popovertarget`, `data-umami-event`…
    pub attrs: Attrs<'a>,
}

pub fn button(props: &Button, label: impl Render) -> Markup {
    let class = cx(&[&ui::button_class(props.variant, props.size, props.block), props.class]);
    let content = html! {
        span data-label { (label) }
        @if props.decorate {
            (icon(Icon::Arrow, "size-[1.1em] shrink-0 transition-transform duration-180 group-hover/btn:translate-x-1"))
        }
    };

    match props.href {
        Some(href) => element("a", &[("href", Some(href)), ("class", Some(&class))], props.attrs, content),
        None => {
            let kind = match props.kind {
                ButtonType::Button => "button",
                ButtonType::Submit => "submit",
            };

            element("button", &[("type", Some(kind)), ("class", Some(&class))], props.attrs, content)
        }
    }
}

/// The page's width: up to 1280px of content between the gutters. Header, sections and footer share these edges.
pub fn container(class: &str, content: Markup) -> Markup {
    html! { div class=(cx(&["mx-auto w-full max-w-page px-gutter", class])) { (content) } }
}

#[derive(Debug, Clone, Copy, Default, PartialEq, Eq)]
pub enum Ground {
    /// The stone.
    #[default]
    Default,
    /// The stone band: information that belongs together.
    Alt,
    /// Basalt in both modes: what draws you in and what is spoken in the circle.
    Dark,
}

#[derive(Debug, Clone, Copy, Default, PartialEq, Eq)]
pub enum Space {
    /// A section's space (`py-section`).
    #[default]
    Default,
    /// The compact space of a band (`py-band`).
    Band,
    None,
}

/// A diagonal top edge that climbs over the section before it.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum Cut {
    Up,
    Down,
}

/// A block of the page. Blocks are parted by space, and by their ground only where it
/// means something. Each ground re-declares the colour roles (`surface-*` in
/// theme.css), so everything inside follows it. A section clips what bleeds out of it.
#[derive(Debug, Clone, Default)]
pub struct Section<'a> {
    pub id: Option<&'a str>,
    pub ground: Ground,
    pub space: Space,
    pub cut: Option<Cut>,
    pub labelledby: Option<&'a str>,
    pub class: &'a str,
    /// Classes for the inner container (grid, etc.).
    pub inner_class: &'a str,
}

pub fn section(props: &Section, content: Markup) -> Markup {
    let ground = match props.ground {
        Ground::Default => "bg-ground",
        Ground::Alt => "surface-alt",
        Ground::Dark => "surface-dark",
    };
    let space = match props.space {
        Space::Default => "py-section",
        Space::Band => "py-band",
        Space::None => "",
    };
    let cut = match props.cut {
        Some(Cut::Up) => "cut-up",
        Some(Cut::Down) => "cut-down",
        None => "",
    };

    html! {
        section id=[props.id] aria-labelledby=[props.labelledby] class=(cx(&["relative overflow-x-clip", ground, space, cut, props.class])) {
            (container(props.inner_class, content))
        }
    }
}

/// A short label above a title, where it says something the title does not (the place, the kind of page).
pub fn eyebrow(class: &str, attrs: Attrs, content: impl Render) -> Markup {
    let class = cx(&["font-sans text-base font-semibold text-fg-muted", class]);

    element("p", &[], &[attrs, &[("class", class.as_str())]].concat(), content.render())
}

#[derive(Debug, Clone, Copy, Default, PartialEq, Eq)]
pub enum HeadSize {
    #[default]
    Section,
    Sub,
}

/// A section heading, with an optional label and lead. Page titles use `page_intro`.
#[derive(Debug, Clone, Default)]
pub struct SectionHead<'a> {
    pub eyebrow: Option<&'a str>,
    pub title: Option<&'a str>,
    pub title_id: Option<&'a str>,
    /// Text, or trusted HTML (`PreEscaped`) such as a link.
    pub lead: Option<Markup>,
    pub size: HeadSize,
    pub class: &'a str,
}

pub fn section_head(props: &SectionHead) -> Markup {
    let title_class = match props.size {
        HeadSize::Section => "max-w-[16em] text-fg wrap-anywhere hyphens-auto text-section",
        HeadSize::Sub => "max-w-[16em] text-fg wrap-anywhere hyphens-auto text-sub",
    };

    html! {
        div class=(cx(&["grid content-start justify-items-start", props.class])) {
            @if let Some(text) = props.eyebrow { (eyebrow("mb-4", &[], text)) }
            @if let Some(title) = props.title { h2 id=[props.title_id] class=(title_class) { (title) } }
            @if let Some(lead) = &props.lead {
                p class="mt-6 max-w-measure text-lg text-fg-soft [&_a]:text-link [&_a]:underline [&_a]:decoration-2 [&_a]:underline-offset-[0.2em] [&_a:hover]:decoration-[3px]" { (lead) }
            }
        }
    }
}

/// A quiet link beside a primary action or under a block: the accent, underlined, with a small arrow.
pub fn text_link(href: &str, class: &str, attrs: Attrs, content: impl Render) -> Markup {
    let class = cx(&[
        "group/link inline-flex min-h-11 items-center gap-1.5 font-sans text-base font-bold text-link underline decoration-2 underline-offset-[0.2em] hover:decoration-[3px]",
        class,
    ]);
    let content = html! {
        (content)
        (icon(Icon::Arrow, "size-[1em] shrink-0 transition-transform duration-180 group-hover/link:translate-x-1 group-active/link:translate-x-1.5"))
    };

    element("a", &[("href", Some(href)), ("class", Some(&class))], attrs, content)
}

/// A form field: the visible label, the control (slot), an optional hint and the error
/// line the form script writes (`<form id>-<name>-error`). The same family on every form.
#[derive(Debug, Clone, Default)]
pub struct Field<'a> {
    /// The control's id.
    pub id: &'a str,
    pub label: &'a str,
    pub optional: bool,
    pub hint: Option<&'a str>,
    pub hint_id: Option<&'a str>,
    pub error_id: Option<&'a str>,
    /// A message the server already knows (a form posted without JavaScript).
    pub error: &'a str,
    pub class: Option<&'a str>,
}

pub fn field(props: &Field, control: Markup) -> Markup {
    html! {
        div class=[props.class] {
            label for=(props.id) class=(ui::FIELD_LABEL) {
                (props.label)
                @if props.optional { span class="font-normal text-fg-muted" { " (optional)" } }
            }
            (control)
            @if let Some(hint) = props.hint { span id=[props.hint_id] class=(ui::FIELD_HINT) { (hint) } }
            @if let Some(error_id) = props.error_id {
                span id=(error_id) class=(ui::FIELD_ERROR) hidden[props.error.is_empty()] { (props.error) }
            }
        }
    }
}

#[derive(Debug, Clone, Copy, Default, PartialEq, Eq)]
pub enum ProseWidth {
    /// A line of running text (~62 characters).
    #[default]
    Measure,
    /// The wider reading column of the legal pages.
    Column,
}

const PROSE: &str = "text-md text-fg [&_h2]:wrap-anywhere [&_h2]:hyphens-auto [&_h3]:wrap-anywhere [&_h3]:hyphens-auto [&_p]:mb-[1.15em] [&_p:last-child]:mb-0 [&_a]:text-link [&_a]:underline [&_a]:decoration-2 [&_a]:underline-offset-[0.2em] [&_a:hover]:decoration-[3px] [&_strong]:font-bold [&_strong]:text-fg [&_h2]:mt-12 [&_h2]:mb-4 [&_h2]:border-t-2 [&_h2]:border-line-bold [&_h2]:pt-4 [&_h2]:text-[clamp(2rem,3.6vw,2.75rem)] [&_h2]:leading-none [&_h2]:text-fg [&_h2:first-child]:mt-0 [&_h2:first-child]:border-t-0 [&_h2:first-child]:pt-0 [&_h3]:mt-8 [&_h3]:mb-3 [&_h3]:font-sans [&_h3]:text-xl [&_h3]:font-bold [&_h3]:text-fg [&_h3:first-child]:mt-0 [&_ul]:mb-[1.15em] [&_ul]:list-disc [&_ul]:pl-5 [&_ol]:mb-[1.15em] [&_ol]:list-decimal [&_ol]:pl-5 [&_li]:mb-2 [&_li]:pl-1 [&_li::marker]:text-fg-muted [&_blockquote]:my-8 [&_blockquote]:border-l-6 [&_blockquote]:border-accent [&_blockquote]:pl-5 [&_blockquote]:font-display [&_blockquote]:font-extrabold [&_blockquote]:text-quote [&_blockquote]:text-fg [&_table]:my-6 [&_table]:w-full [&_td]:border-b [&_td]:border-line [&_td]:px-3 [&_td]:py-2 [&_td]:text-sm [&_th]:border-b [&_th]:border-line [&_th]:px-3 [&_th]:py-2 [&_th]:text-left [&_th]:text-sm [&_th]:font-bold [&_th]:text-fg";

/// Shared typography for page content and text from the back office: paragraphs, links,
/// lists, subheadings, quotes and tables, on the reading measure. Element styles are
/// descendant variants, so they apply to written markup and to HTML strings alike
/// (pass those as `PreEscaped`, e.g. `text_to_html`'s output).
pub fn prose(width: ProseWidth, class: &str, content: Markup) -> Markup {
    let width = match width {
        ProseWidth::Measure => "max-w-measure",
        ProseWidth::Column => "max-w-column",
    };

    html! { div class=(cx(&[width, PROSE, class])) { (content) } }
}

/// One row of a `link_list`.
#[derive(Debug, Clone)]
pub struct LinkItem<'a> {
    pub href: &'a str,
    pub title: &'a str,
    pub text: Option<&'a str>,
}

/// Where to go next: whole rows between thin lines as links, a title, an optional line, a small arrow.
pub fn link_list(items: &[LinkItem], class: &str) -> Markup {
    html! {
        ul class=(cx(&["grid border-t-2 border-line-bold", class])) role="list" {
            @for item in items {
                li class="border-b border-line-strong" {
                    a href=(item.href) class="group/row grid min-h-14 grid-cols-[minmax(0,1fr)_auto] items-center gap-x-6 gap-y-1 py-4" {
                        span class="text-xl font-bold text-fg transition-colors duration-180" { (item.title) }
                        span aria-hidden="true" class="grid size-9 shrink-0 place-items-center border-2 border-line-bold text-fg transition-colors duration-150 group-hover/row:border-fg group-focus-visible/row:border-fg col-start-2 row-span-2 row-start-1" {
                            (icon_bare(Icon::Arrow, "size-4 motion-safe:transition-transform motion-safe:group-hover/row:translate-x-0.5"))
                        }
                        @if let Some(text) = item.text { span class="text-base text-fg-muted" { (text) } }
                    }
                }
            }
        }
    }
}

/// The FAQ: a thick rule over the first question; each item closes with its own rule.
pub fn accordion(class: &str, items: Markup) -> Markup {
    html! { div class=(cx(&["grid border-t-2 border-line-bold", class])) { (items) } }
}

/// One FAQ item: a native `<details>`, so keyboard and screen readers work as always.
/// The answer opens and closes with a height transition on `::details-content` where
/// `interpolate-size` exists (global.css, "FAQ"); elsewhere, and under reduced motion,
/// it toggles at once.
pub fn accordion_item(question: &str, answer: Markup) -> Markup {
    let short: String = question.chars().take(50).collect();

    html! {
        details itemprop="mainEntity" itemscope itemtype="https://schema.org/Question" data-accordion class="group/item border-b-2 border-line-bold" {
            summary class="group/row flex min-h-15 list-none items-center justify-between gap-6 py-4 text-left [&::-webkit-details-marker]:hidden" data-umami-event="faq-expand" data-umami-event-question=(short) {
                span itemprop="name" class="font-sans text-xl font-bold text-pretty text-fg transition-colors duration-180" { (question) }
                // A plus whose upright bar folds away into a minus when open.
                span aria-hidden="true" class="shrink-0 font-display text-[2.25rem] leading-none font-extrabold text-accent transition-transform duration-180 item-open:rotate-45" { "+" }
            }
            div itemprop="acceptedAnswer" itemscope itemtype="https://schema.org/Answer" {
                div itemprop="text" class="max-w-[62ch] pr-10 pb-6 text-md text-fg [&_a]:text-link [&_a]:underline [&_a]:decoration-2 [&_a]:underline-offset-[0.2em] [&_a:hover]:decoration-[3px]" {
                    (answer)
                }
            }
        }
    }
}

/// The line under a form's button where the form script says what happened: sent, or
/// what to fix. Empty and hidden until then; `form` is the form's id, the line `<id>-status`.
pub fn form_status(form: &str, class: &str) -> Markup {
    html! { p id=(format!("{form}-status")) data-form-status aria-live="polite" hidden class=(cx(&[ui::FORM_STATUS, class])) {} }
}

/// Anti-spam field: off-screen rather than `display: none` (which some bots skip), hidden from assistive tech and the keyboard.
pub fn honeypot() -> Markup {
    html! {
        div class="absolute -left-[9999px] size-px overflow-hidden" aria-hidden="true" {
            label {
                "Website"
                input type="text" name="website" tabindex="-1" autocomplete="off";
            }
        }
    }
}

/// The opening of a sub-page.
#[derive(Debug, Clone, Default)]
pub struct PageIntro<'a> {
    pub eyebrow: Option<&'a str>,
    pub title: &'a str,
    pub id: Option<&'a str>,
    pub title_id: Option<&'a str>,
}

/// The opening of a sub-page, on the stone above a thick rule: label, title, lead and
/// any actions. A long word in the title hyphenates rather than overflows. It arrives
/// once on load (global.css, "The opening").
pub fn page_intro(props: &PageIntro, lead: Option<Markup>, actions: Option<Markup>) -> Markup {
    let words = split_text(props.title);

    html! {
        section id=[props.id] data-opening aria-labelledby=[props.title_id] class="border-b-2 border-line-bold pt-[calc(var(--spacing-header)+3rem)] pb-12 md:pt-[calc(var(--spacing-header)+5rem)] md:pb-20" {
            (container("grid justify-items-start", html! {
                @if let Some(text) = props.eyebrow { (eyebrow("mb-3", &[("data-enter", "")], text)) }
                h1 id=[props.title_id] data-enter="words" class="max-w-[14ch] text-page wrap-anywhere hyphens-auto" { (PreEscaped(&words.html)) }
                @if let Some(lead) = lead {
                    div data-enter style=(after_words(words.count, 0)) class="mt-8 max-w-[52ch] text-lg" { (lead) }
                }
                @if let Some(actions) = actions {
                    div data-enter style=(after_words(words.count, 1)) class="mt-8 flex flex-wrap items-center gap-x-6 gap-y-3" { (actions) }
                }
            }))
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn button_is_a_link_with_href_and_a_button_without() {
        let link = button(&Button { href: Some("/event"), size: ButtonSize::Lg, class: "max-sm:w-full", ..Default::default() }, "Termine")
            .into_string();

        assert!(link.starts_with("<a href=\"/event\" class=\"cut group/btn "), "{link}");
        assert!(link.ends_with(" min-h-14 gap-2.5 px-7 py-2.5 text-md max-sm:w-full\"><span data-label>Termine</span></a>"));

        let submit = button(
            &Button {
                kind: ButtonType::Submit,
                decorate: true,
                attrs: &[("data-umami-event", "x\"y"), ("data-busy", "")],
                ..Default::default()
            },
            "Senden",
        )
        .into_string();

        assert!(submit.starts_with("<button type=\"submit\" class=\"cut "));
        assert!(submit.contains("data-umami-event=\"x&quot;y\" data-busy><span data-label>Senden</span><svg"));
        assert!(submit.ends_with("</svg></button>"));
    }

    #[test]
    fn section_field_and_intro() {
        let s = section(&Section { id: Some("fragen"), ground: Ground::Alt, cut: Some(Cut::Up), ..Default::default() }, html! { "x" });

        assert_eq!(
            s.into_string(),
            "<section id=\"fragen\" class=\"relative overflow-x-clip surface-alt py-section cut-up\"><div class=\"mx-auto w-full max-w-page px-gutter\">x</div></section>"
        );

        let f = field(&Field { id: "a", label: "Name", optional: true, error_id: Some("a-error"), ..Default::default() }, html! {})
            .into_string();

        assert!(f.starts_with("<div><label for=\"a\" class=\"mb-1.5 block text-md font-bold text-fg\">Name<span class=\"font-normal text-fg-muted\"> (optional)</span></label>"));
        assert!(f.ends_with("hidden></span></div>"));

        let intro = page_intro(&PageIntro { title: "Impressum", eyebrow: Some("Recht"), ..Default::default() }, None, None).into_string();

        assert!(intro.contains("<p data-enter class=\"font-sans text-base font-semibold text-fg-muted mb-3\">Recht</p>"));
        assert!(intro.contains("<span data-word class=\"inline-block\" style=\"--i: 0\">Impressum</span>"));
    }
}

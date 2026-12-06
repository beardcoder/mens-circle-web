//! Class recipes of the design system: complete, static Tailwind class strings, so
//! Tailwind finds every class and components never assemble fragments. The components
//! in `views::components` wrap these; the back office uses them directly.
//! See CLAUDE.md ("Design").

#[derive(Debug, Clone, Copy, Default, PartialEq, Eq)]
pub enum ButtonVariant {
    /// The one main action of a module: the ember under a char label; under the pointer the text colour's slab.
    #[default]
    Primary,
    /// A further action beside it: outlined in the text colour. The clip takes the border off the cut corner, so the corner draws its own edge.
    Secondary,
}

#[derive(Debug, Clone, Copy, Default, PartialEq, Eq)]
pub enum ButtonSize {
    /// The admin's dense row buttons: still well clear of the 24px minimum target.
    Xs,
    /// The header's action, the admin's field rows.
    Sm,
    #[default]
    Md,
    Lg,
}

/// One shape for every button: square, cut at the lower right corner, a 2px edge, the label bold. Under the pointer it moves up the diagonal; pressed, it settles.
const BUTTON_BASE: &str = "cut group/btn relative inline-flex items-center justify-center border-2 text-center font-sans font-bold leading-tight no-underline transition-[background-color,color,border-color,translate] duration-150 ease-out disabled:pointer-events-none disabled:opacity-50 aria-disabled:pointer-events-none aria-disabled:opacity-50 aria-busy:cursor-progress aria-busy:opacity-70 [@media(hover:hover)]:hover:translate-x-0.5 [@media(hover:hover)]:hover:-translate-y-0.5 active:translate-x-0 active:translate-y-0.5 motion-reduce:translate-0!";

const BUTTON_PRIMARY: &str = "border-accent bg-accent text-on-accent hover:border-fg hover:bg-fg hover:text-surface";
const BUTTON_SECONDARY: &str = "border-fg bg-transparent text-fg after:pointer-events-none after:absolute after:-right-0.5 after:-bottom-0.5 after:size-[0.7rem] after:bg-[linear-gradient(to_bottom_right,transparent_calc(50%-2.5px),currentColor_calc(50%-2.5px),currentColor_50%,transparent_50%)] hover:bg-fg hover:text-surface hover:after:opacity-0";

/// Heights and text sizes are shared with the fields (`control`), so a field and its button stand as one row.
fn button_size(size: ButtonSize) -> &'static str {
    match size {
        ButtonSize::Xs => "min-h-9 gap-1.5 px-4 py-1.5 text-sm",
        ButtonSize::Sm => "min-h-11 gap-2 px-5 py-1 text-base",
        ButtonSize::Md => "min-h-13 gap-2 px-6 py-2.5 text-md",
        ButtonSize::Lg => "min-h-14 gap-2.5 px-7 py-2.5 text-md",
    }
}

/// Joins class lists, skipping empty ones (Astro's `class:list`).
pub fn cx(parts: &[&str]) -> String {
    parts.iter().map(|p| p.trim()).filter(|p| !p.is_empty()).collect::<Vec<_>>().join(" ")
}

/// The classes of a button (or of a link that looks like one).
pub fn button_class(variant: ButtonVariant, size: ButtonSize, block: bool) -> String {
    let variant = match variant {
        ButtonVariant::Primary => BUTTON_PRIMARY,
        ButtonVariant::Secondary => BUTTON_SECONDARY,
    };

    cx(&[BUTTON_BASE, variant, button_size(size), if block { "w-full" } else { "" }])
}

/// A link inside running text: the deepened ember, underlined; the line thickens under the pointer.
pub const LINK: &str = "text-link underline decoration-2 underline-offset-[0.2em] hover:decoration-[3px]";

#[derive(Debug, Clone, Copy, Default, PartialEq, Eq)]
pub enum ControlSize {
    /// The public forms.
    #[default]
    Md,
    /// The admin's fields.
    Sm,
    /// A select inside a dense admin row.
    Xs,
}

#[derive(Debug, Clone, Copy, Default, PartialEq, Eq)]
pub enum ControlShape {
    /// One line: inputs and selects.
    #[default]
    Pill,
    /// A textarea.
    Multiline,
}

/// Shared input surface. The visible outline and keyboard focus follow the current ground.
const CONTROL_BASE: &str = "min-w-0 border-2 border-line-bold bg-surface font-sans text-fg placeholder:text-fg-muted disabled:cursor-not-allowed disabled:opacity-50 aria-invalid:border-3 aria-invalid:border-danger";

/// The buttons' heights and text sizes; 16px at least on the public forms, anything smaller makes iOS zoom on focus.
fn control_size(size: ControlSize) -> &'static str {
    match size {
        ControlSize::Md => "block min-h-13 w-full px-3.5 py-2.5 text-md leading-normal",
        ControlSize::Sm => "block min-h-11 w-full px-3 py-2 text-base leading-normal",
        ControlSize::Xs => "inline-block min-h-9 w-auto px-3 py-1.5 text-sm leading-normal",
    }
}

/// Text inputs, textareas and selects: one family everywhere. `Md` on the public forms, `Sm` and `Xs` in the admin.
pub fn control(size: ControlSize, shape: ControlShape) -> String {
    cx(&[CONTROL_BASE, control_size(size), if shape == ControlShape::Multiline { "min-h-44 resize-y" } else { "" }])
}

/// A field's label: always visible, above its control.
pub const FIELD_LABEL: &str = "mb-1.5 block text-md font-bold text-fg";
pub const FIELD_HINT: &str = "mt-1.5 block text-sm text-fg-muted";

/// Written by the form script; `hidden` until the action rejects the field. Colour is
/// never the only signal: the message carries a mark of its own. It arrives: 4px up
/// and in, 200ms (`@starting-style`), so an answer does not pop into the form.
pub const FIELD_ERROR: &str = r#"mt-2 flex items-start gap-2 text-base font-bold text-danger transition-[opacity,translate,display] transition-discrete duration-200 ease-out starting:translate-y-1 starting:opacity-0 motion-reduce:starting:translate-y-0 before:mt-px before:grid before:size-4.5 before:shrink-0 before:place-items-center before:bg-danger before:text-[0.6875rem] before:leading-none before:font-bold before:text-surface before:content-["!"]"#;

/// A form's own answer under its button, written by the form script: what actually happened, in words, with a mark.
pub const FORM_STATUS: &str = r#"flex items-start gap-2 text-base font-medium transition-[opacity,translate,display] transition-discrete duration-200 ease-out starting:translate-y-1 starting:opacity-0 motion-reduce:starting:translate-y-0 before:mt-0.5 before:grid before:size-5 before:shrink-0 before:place-items-center before:text-xs before:leading-none before:font-bold before:text-surface data-[tone=error]:text-danger data-[tone=error]:before:bg-danger data-[tone=error]:before:content-["!"] data-[tone=success]:text-fg data-[tone=success]:before:bg-fg data-[tone=success]:before:content-["✓"]"#;

pub const CHECKBOX: &str = "mt-0.5 size-5 shrink-0 cursor-pointer accent-accent";

/// Decorative end mark on a whole clickable row. The row provides the focus and touch target.
pub const ROW_DISC: &str = "grid size-9 shrink-0 place-items-center border-2 border-line-bold text-fg transition-colors duration-150 group-hover/row:border-fg group-focus-visible/row:border-fg";

/// A short label over data or a group: sentence case in the secondary text colour.
pub const LABEL: &str = "font-sans text-base text-fg-muted";

/// The margin column: from `lg` a margin on columns 1–3 for what labels the content
/// (an index number, a note, the labels of data) beside the content on 4–12. A title
/// may start in the margin and run into the content (`CROSS`, columns 1–10), crossing
/// the line between them. Below `lg` everything stacks, the margin first. Always on the left.
pub mod margin {
    /// The grid itself: one column, twelve from `lg`.
    pub const GRID: &str = "grid grid-cols-1 gap-x-grid lg:grid-cols-12";
    /// The margin: columns 1–3.
    pub const SIDE: &str = "min-w-0 lg:col-span-3";
    /// The content: columns 4–12.
    pub const CONTENT: &str = "min-w-0 lg:col-span-9 lg:col-start-4";
    /// A reading column in the content: columns 4–10, about a line of running text.
    pub const READING: &str = "min-w-0 lg:col-span-7 lg:col-start-4";
    /// A title that starts in the margin and crosses into the content: columns 1–10.
    pub const CROSS: &str = "min-w-0 lg:col-span-10";
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn recipes_join_like_the_original() {
        assert!(
            button_class(ButtonVariant::Primary, ButtonSize::Sm, false).ends_with("hover:text-surface min-h-11 gap-2 px-5 py-1 text-base")
        );
        assert!(button_class(ButtonVariant::Secondary, ButtonSize::Lg, true).ends_with("min-h-14 gap-2.5 px-7 py-2.5 text-md w-full"));
        assert!(control(ControlSize::Md, ControlShape::Multiline).ends_with("text-md leading-normal min-h-44 resize-y"));
        assert_eq!(cx(&["a", "", " b "]), "a b");
    }
}

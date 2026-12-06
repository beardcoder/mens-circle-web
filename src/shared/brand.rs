//! The brand's primitive colours, for code that cannot read CSS: the mails built here,
//! the listmonk templates (copied by hand) and the logo files. `assets/styles/theme.css`
//! holds the same values as `--p-*`; the tests fail when either drifts.
pub struct Brand {
    pub paper: &'static str,
    pub ink: &'static str,
    pub char: &'static str,
    pub moss: &'static str,
    pub accent: &'static str,
}

pub const BRAND: Brand = Brand { paper: "#efece6", ink: "#1a1d1c", char: "#0b0d0c", moss: "#3b4a3a", accent: "#e2491b" };

/// The theme's mixed tones the mails use, by role (light values; `on_ink` on the dark masthead and footer).
pub struct MailColours {
    pub muted: &'static str,
    pub muted_on_ink: &'static str,
    pub link: &'static str,
    pub link_on_ink: &'static str,
    pub line: &'static str,
    pub line_strong: &'static str,
    pub line_on_ink: &'static str,
}

pub const MAIL: MailColours = MailColours {
    muted: "#565755",
    muted_on_ink: "#abaaa5",
    link: "#9e3a1b",
    link_on_ink: "#e78768",
    line: "#c9c7c2",
    line_strong: "#abaaa5",
    line_on_ink: "#3c3e3c",
};

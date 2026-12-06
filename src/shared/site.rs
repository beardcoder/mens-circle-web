//! The site's own configuration (`assets/data/site.json`, `navigation.json`). The brand
//! name comes from `site().site_name` only; never type it out.
use std::sync::LazyLock;

use serde::Deserialize;

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct SocialLink {
    #[serde(rename = "type")]
    pub kind: String,
    pub value: String,
    pub label: String,
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Geo {
    pub lat: f64,
    pub lng: f64,
    pub locality: String,
    pub region: String,
    pub postal_code: String,
    pub country: String,
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Site {
    pub site_name: String,
    pub tagline: String,
    pub description: String,
    pub footer_description: String,
    pub contact_email: String,
    pub contact_phone: String,
    pub location: String,
    pub whatsapp_community_link: String,
    pub footer_text: String,
    pub social_links: Vec<SocialLink>,
    pub geo: Geo,
    pub theme_color: String,
    pub theme_color_dark: String,
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct NavLink {
    pub label: String,
    pub url: String,
    #[serde(default)]
    pub umami_target: Option<String>,
}

#[derive(Debug, Deserialize)]
pub struct HeaderNav {
    pub links: Vec<NavLink>,
    pub cta: NavLink,
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Navigation {
    pub header: HeaderNav,
    pub footer_primary: Vec<NavLink>,
    pub footer_contact: Vec<NavLink>,
    pub footer_legal: Vec<NavLink>,
}

static SITE: LazyLock<Site> =
    LazyLock::new(|| serde_json::from_str(include_str!("../../assets/data/site.json")).expect("site.json"));
static NAVIGATION: LazyLock<Navigation> =
    LazyLock::new(|| serde_json::from_str(include_str!("../../assets/data/navigation.json")).expect("navigation.json"));

pub fn site() -> &'static Site {
    &SITE
}

pub fn navigation() -> &'static Navigation {
    &NAVIGATION
}

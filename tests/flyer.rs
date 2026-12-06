//! The flyer is one A4 page of PDF. krilla writes PDF without the spaces pdfkit put
//! between names (`/Type/Page`, `/MediaBox[...]`); the checks are otherwise the
//! TypeScript test's.
use mens_circle::config::Config;
use mens_circle::services::flyer::{content_disposition, flyer_pdf, render_flyer};
use mens_circle::shared::records::{Event, EventRow};

fn evening() -> Event {
    Event::from_row(EventRow {
        slug: "testabend".into(),
        title: "Männerkreis".into(),
        event_date: "2099-01-01".into(),
        start_time: "19:00".into(),
        end_time: "21:30".into(),
        location: "Gemeindehaus".into(),
        street: "Hauptstraße 1".into(),
        postal_code: "94315".into(),
        city: "Straubing".into(),
        ..Default::default()
    })
}

#[test]
fn the_flyer_renders_one_a4_page_as_a_pdf() {
    let pdf = render_flyer(&evening(), "https://mens-circle.de/").unwrap();
    let body = String::from_utf8_lossy(&pdf);
    let pages = regex::Regex::new(r"/Type\s*/Page\b").unwrap();

    assert_eq!(&pdf[..4], b"%PDF");
    assert_eq!(pages.find_iter(&body).count(), 1);
    assert!(body.contains("/MediaBox[0 0 595.28 841.89]"));
}

#[test]
fn the_flyer_carries_the_fonts_and_the_title() {
    let pdf = flyer_pdf(&evening(), &Config::for_tests()).unwrap();
    let body = String::from_utf8_lossy(&pdf);

    // Three embedded TrueType subsets: the display face and Public Sans in two weights.
    assert_eq!(body.matches("/FontFile2").count(), 3);
    assert!(body.contains("/Title<"));
    assert_eq!(content_disposition("testabend"), "inline; filename=\"maennerkreis-testabend.pdf\"");
}

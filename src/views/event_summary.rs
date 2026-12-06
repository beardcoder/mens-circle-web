//! Every date the site shows: the date, the facts, the seat bar and the action, fed by
//! `shared::event_status::SummaryView`. The back office shows the next evening with it too.
use maud::{Markup, html};

use super::brand::seat_bar;
use super::ui::{self, ButtonSize, ButtonVariant, cx};
use crate::shared::event_status::{SummaryState, SummaryView};

/// Open on its ground, no card: the date, the facts as small columns, the seat bar (how
/// full the circle is) and the fitting action. `location` names the place for the
/// analytics event of the action (`data-umami-event-location`).
pub fn event_summary(view: &SummaryView, show_action: bool, location: Option<&str>) -> Markup {
    // With seats to show, the seats become the bar; a past evening keeps them in words.
    let mut rows = vec![("Zeit", view.facts.time.as_str()), ("Ort", view.facts.place.as_str()), ("Beitrag", view.facts.fee.as_str())];

    if view.seats.is_none() {
        rows.push(("Plätze", view.facts.seats.as_str()));
    }

    let variant = if view.state == SummaryState::Full { ButtonVariant::Secondary } else { ButtonVariant::Primary };

    html! {
        div data-summary data-state=(view.state.as_str()) class="@container grid grid-cols-[minmax(0,1fr)] content-start" {
            p class=(ui::LABEL) { (view.kicker) }
            p class="mt-2 min-w-0 font-display text-sub font-extrabold text-fg" {
                time datetime=(view.datetime) {
                    @for line in [&view.title.0, &view.title.1] { span class="block text-balance" { (line) } }
                }
            }
            dl class="mt-6 grid grid-cols-2 gap-x-6 gap-y-5 @md:grid-cols-3" {
                @for (label, value) in &rows {
                    div class="grid min-w-0 content-start gap-1 border-t-4 border-line-bold pt-3" {
                        dt class="text-sm text-fg-muted" { (label) }
                        dd class="font-display text-xl font-extrabold text-fg wrap-anywhere" { (value) }
                    }
                }
            }
            @if view.seats.is_some() { (seat_bar(view.seats, &view.facts.seats, false, "mt-6")) }
            @if let Some(action) = view.action.as_ref().filter(|_| show_action) {
                a href=(action.href) class=(cx(&[&ui::button_class(variant, ButtonSize::Lg, false), "mt-8 w-fit max-sm:w-full"]))
                    data-umami-event="cta-click" data-umami-event-location=[location] data-umami-event-state=(view.state.as_str()) {
                    (action.label)
                }
            }
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::shared::event_status::{Action, SummaryFacts};
    use crate::shared::seats::Seats;

    fn view(state: SummaryState, seats: Option<Seats>) -> SummaryView {
        SummaryView {
            state,
            kicker: "Nächster Termin".into(),
            title: ("Mittwoch,".into(), "16. Dezember 2026".into()),
            datetime: "2026-12-16".into(),
            facts: SummaryFacts {
                time: "19:00–21:30 Uhr".into(),
                place: "Straubing".into(),
                fee: "Spendenbasis".into(),
                seats: "7 von 8 Plätzen frei".into(),
            },
            seats,
            action: Some(Action { label: "Zur Anmeldung".into(), href: "/event/maennerkreis-open".into() }),
        }
    }

    #[test]
    fn open_summary_with_bar_and_action() {
        let html = event_summary(&view(SummaryState::Open, Some(Seats { total: 8, free: 7 })), true, Some("event-landing")).into_string();

        assert!(html.contains("<time datetime=\"2026-12-16\"><span class=\"block text-balance\">Mittwoch,</span><span class=\"block text-balance\">16. Dezember 2026</span></time>"));
        assert!(!html.contains("Plätze</dt>"));
        assert!(html.contains("<p data-seat-text class=\"text-md font-bold text-fg\">7 von 8 Plätzen frei</p>"));
        assert!(html.contains("text-md mt-8 w-fit max-sm:w-full\" data-umami-event=\"cta-click\" data-umami-event-location=\"event-landing\" data-umami-event-state=\"open\">Zur Anmeldung</a>"));
    }

    #[test]
    fn past_summary_keeps_the_seats_in_words() {
        let html = event_summary(&view(SummaryState::Past, None), false, None).into_string();

        assert!(html.contains("<dt class=\"text-sm text-fg-muted\">Plätze</dt>"));
        assert!(!html.contains("data-seats") && !html.contains("<a "));
    }
}

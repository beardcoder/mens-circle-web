//! What the host can do on an evening's page in the back office, by the `intent` its
//! forms post. Each answers with the code of the note the page shows next (admin.rs).
use super::admin::{Form, field, read_person_form};
use super::registration::{SeatOutcome, seat_by_hand, send_confirmation, send_event_message};
use crate::app::App;
use crate::shared::records::{Event, Registration};

/// The registration a form names, only if it belongs to this evening.
fn own(app: &App, event: &Event, form: &Form) -> crate::store::Result<Option<Registration>> {
    Ok(app.store.registration_by_id(&field(form, "registration", 500))?.filter(|r| r.event_id == event.id))
}

/// Runs the form's intent; the answer is the note's code (`?ok=<code>`).
pub async fn handle_event_post(app: &App, event: &Event, form: &Form) -> crate::store::Result<String> {
    let intent = field(form, "intent", 500);
    let code = match intent.as_str() {
        "publish" => {
            app.store.set_event_published(&event.id, true)?;
            "published".to_string()
        }
        "unpublish" => {
            app.store.set_event_published(&event.id, false)?;
            "unpublished".to_string()
        }
        "add" => match read_person_form(form).person {
            None => "invalid".into(),
            Some(person) => match seat_by_hand(app, &event.id, person, form.get("notify").is_some_and(|v| !v.is_empty())).await? {
                SeatOutcome::Seated => "seated".into(),
                SeatOutcome::Duplicate => "duplicate".into(),
                SeatOutcome::Missing => "invalid".into(),
            },
        },
        "message" => {
            let subject = field(form, "subject", 150);
            let body = field(form, "body", 5000);

            if subject.is_empty() || body.is_empty() {
                "invalid".into()
            } else {
                let (sent, failed) = send_event_message(app, &event.id, &subject, &body).await?;

                if sent + failed == 0 {
                    "no-recipients".into()
                } else if failed > 0 {
                    "mail-failed".into()
                } else {
                    format!("sent-{sent}")
                }
            }
        }
        "cancel" | "restore" | "remove" | "note" | "resend" => {
            let Some(registration) = own(app, event, form)? else {
                return Ok("invalid".into());
            };

            match intent.as_str() {
                "cancel" => {
                    app.store.set_registration_status(&registration.id, true)?;
                    "cancelled".into()
                }
                "restore" => {
                    app.store.set_registration_status(&registration.id, false)?;
                    "restored".into()
                }
                "remove" => {
                    app.store.delete_registration(&registration.id)?;
                    "deleted".into()
                }
                "note" => {
                    app.store.set_registration_note(&registration.id, &field(form, "note", 1000))?;
                    "saved".into()
                }
                _ => {
                    if send_confirmation(app, event, &registration).await {
                        "resent".into()
                    } else {
                        "mail-failed".into()
                    }
                }
            }
        }
        _ => "invalid".into(),
    };

    Ok(code)
}

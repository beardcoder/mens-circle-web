//! What the site does with registrations outside a request: the reminder pass
//! (reminder_window.rs decides who is due) and the deletion of old registrations.
//! scheduler.rs runs both.
use chrono::{DateTime, Utc};

use super::cancel_token::cancel_url_for;
use super::reminder_window::{ReminderKind, candidate_days, reminder_due};
use crate::app::App;
use crate::mail;
use crate::shared::records::holds_a_seat;
use crate::shared::time::{add_days, iso, today_berlin};
use crate::store::{EventFilter, StampColumn};

/// One idempotent pass: every seat of a published event in its reminder window that
/// has none yet. Answers how many reminders left.
pub async fn run_reminders(app: &App, now: DateTime<Utc>) -> crate::store::Result<usize> {
    let (from, to) = candidate_days(now);
    let filter = EventFilter { from: Some(from), before: Some(to), published: Some(true), ..Default::default() };
    let mut sent = 0;

    for event in app.store.list_events(&filter)? {
        let Some(kind) = reminder_due(&event.event_date, &event.start_time, now) else {
            continue;
        };

        for registration in app.store.registrations_of(&event.id)? {
            if !holds_a_seat(&registration.status) || registration.reminder_sent_at.is_some() {
                continue;
            }

            let cancel_url = cancel_url_for(&app.config, &registration.id, &event.event_date);
            let message = mail::event_reminder(&app.config, &event, &registration.person(), kind == ReminderKind::Today, &cancel_url);

            if !app.mailer.deliver(message).await {
                continue;
            }

            app.store.stamp_registration(&registration.id, StampColumn::ReminderSentAt, &iso(now))?;
            sent += 1;
        }
    }

    Ok(sent)
}

/// Data minimisation: `days` (`RETENTION_DAYS`) after an event's day its
/// registrations are deleted, and with them every person who is on no other list.
/// Voices carry no address at all.
pub fn run_retention(app: &App, now: DateTime<Utc>, days: i64) -> crate::store::Result<usize> {
    let done = app.store.delete_registrations_before(&add_days(&today_berlin(now), -days))?;

    tracing::info!("[retention] {}", serde_json::json!({ "registrations": done }));

    Ok(done)
}

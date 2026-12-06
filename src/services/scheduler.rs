//! The site's clock, in process: every quarter hour the reminder pass, and once a
//! Berlin day (from 03:00) the deletion of old registrations. Started once by the web
//! layer; a second start is a no-op. More than one replica would send reminders
//! twice, one more reason for a single process.
use std::sync::atomic::{AtomicBool, Ordering};
use std::time::Duration;

use chrono::{DateTime, Utc};
use tokio::time::{Instant, MissedTickBehavior};

use super::tasks::{run_reminders, run_retention};
use crate::app::{App, AppState};
use crate::shared::time::berlin_clock;

const FIRST_TICK: Duration = Duration::from_secs(20);
const TICK: Duration = Duration::from_secs(15 * 60);
const RETENTION_FROM: u32 = 3 * 60;
const RETENTION_KEY: &str = "retention_day";

static STARTED: AtomicBool = AtomicBool::new(false);

/// One pass: the reminders, then the retention if today's has not run yet.
/// A failure is logged and the next tick tries again.
pub async fn tick(app: &App, now: DateTime<Utc>) {
    if let Err(err) = run_reminders(app, now).await {
        tracing::error!("[scheduler] pass failed {err}");
        return;
    }

    let clock = berlin_clock(now);
    let result = (|| -> crate::store::Result<()> {
        if clock.minutes >= RETENTION_FROM && app.store.get_meta(RETENTION_KEY)?.as_deref() != Some(clock.day.as_str()) {
            run_retention(app, now, app.config.retention_days)?;
            app.store.set_meta(RETENTION_KEY, &clock.day)?;
        }

        Ok(())
    })();

    if let Err(err) = result {
        tracing::error!("[scheduler] pass failed {err}");
    }
}

/// Spawns the clock on the current tokio runtime: the first pass after 20 s, then
/// every 15 min from the start. Call it once the server runs; later calls do nothing.
pub fn start_scheduler(app: AppState) {
    if STARTED.swap(true, Ordering::SeqCst) {
        return;
    }

    let start = Instant::now();

    tokio::spawn(async move {
        let mut every = tokio::time::interval_at(start + TICK, TICK);

        every.set_missed_tick_behavior(MissedTickBehavior::Delay);
        tokio::time::sleep(FIRST_TICK).await;
        tick(&app, Utc::now()).await;

        loop {
            every.tick().await;
            tick(&app, Utc::now()).await;
        }
    });
}

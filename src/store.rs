//! Every query the site runs, for the public pages and the back office alike: events
//! with their seats, registrations with the person behind them, people, voices,
//! sign-in sessions and the messages sent to an evening. Synchronous; rows
//! soft-deleted by the first back office (`deleted`) stay unseen. Pages and handlers
//! never write SQL.
use std::sync::{Mutex, MutexGuard};

use rusqlite::{Connection, OptionalExtension, Row, params, params_from_iter, types::Value};
use unicode_normalization::UnicodeNormalization;

use crate::db::{new_id, open_database};
use crate::shared::records::{
    Event, EventMessage, EventRow, Participant, Person, Registration, Testimonial, TestimonialRecord, holds_a_seat,
};
use crate::shared::time::now_iso;

pub type Result<T> = rusqlite::Result<T>;

/// The database, opened on first use (nothing opens at start, so a broken file is a
/// 503, never a crash).
pub struct Store {
    path: String,
    conn: Mutex<Option<Connection>>,
}

const SEATS: &str =
    "(select count(*) from registrations r where r.event_id = e.id and r.deleted is null and r.status in ('registered', 'attended'))";

fn event_sql() -> String {
    format!(
        "select e.id, e.title, e.slug, e.description, e.event_date, e.start_time, e.end_time, e.location, e.location_details, \
         e.street, e.postal_code, e.city, e.latitude, e.longitude, e.max_participants, e.cost_basis, e.is_published, e.updated_at, \
         {SEATS} as seats_taken from events e where e.deleted is null"
    )
}

fn event_from(r: &Row) -> Result<Event> {
    Ok(Event::from_row(EventRow {
        id: r.get(0)?,
        title: r.get(1)?,
        slug: r.get(2)?,
        description: r.get(3)?,
        event_date: r.get(4)?,
        start_time: r.get(5)?,
        end_time: r.get(6)?,
        location: r.get(7)?,
        location_details: r.get(8)?,
        street: r.get(9)?,
        postal_code: r.get(10)?,
        city: r.get(11)?,
        latitude: r.get(12)?,
        longitude: r.get(13)?,
        max_participants: r.get(14)?,
        cost_basis: r.get(15)?,
        is_published: r.get::<_, i64>(16)? != 0,
        updated_at: r.get(17)?,
        seats_taken: r.get(18)?,
    }))
}

const REGISTRATION: &str = "
  select r.id, r.event_id, r.participant_id, r.status, r.note, r.registered_at, r.cancelled_at,
         r.confirmation_sent_at, r.reminder_sent_at, r.created_at,
         p.first_name, p.last_name, p.email, p.phone
  from registrations r join participants p on p.id = r.participant_id
  where r.deleted is null";

fn registration_from(r: &Row) -> Result<Registration> {
    Ok(Registration {
        id: r.get(0)?,
        event_id: r.get(1)?,
        participant_id: r.get(2)?,
        status: r.get(3)?,
        note: r.get(4)?,
        registered_at: r.get(5)?,
        cancelled_at: r.get(6)?,
        confirmation_sent_at: r.get(7)?,
        reminder_sent_at: r.get(8)?,
        created_at: r.get(9)?,
        first_name: r.get(10)?,
        last_name: r.get(11)?,
        email: r.get(12)?,
        phone: r.get(13)?,
    })
}

const PARTICIPANT: &str = "
  select p.id, p.first_name, p.last_name, p.email, p.phone, p.created_at,
    (select count(*) from registrations r join events e on e.id = r.event_id
      where r.participant_id = p.id and r.deleted is null and e.deleted is null and r.status in ('registered', 'attended')) as evenings,
    (select max(substr(e.event_date, 1, 10)) from registrations r join events e on e.id = r.event_id
      where r.participant_id = p.id and r.deleted is null and e.deleted is null and r.status in ('registered', 'attended')) as last_day
  from participants p";

fn participant_from(r: &Row) -> Result<Participant> {
    Ok(Participant {
        id: r.get(0)?,
        first_name: r.get(1)?,
        last_name: r.get(2)?,
        email: r.get(3)?,
        phone: r.get(4)?,
        created_at: r.get(5)?,
        evenings: r.get(6)?,
        last_day: r.get(7)?,
    })
}

/// Filters for `list_events`: `from` inclusive, `before` exclusive; soonest first unless `newest_first`.
#[derive(Debug, Clone, Default)]
pub struct EventFilter {
    pub from: Option<String>,
    pub before: Option<String>,
    pub published: Option<bool>,
    pub newest_first: bool,
    pub limit: Option<i64>,
}

/// What the host edits of an event.
#[derive(Debug, Clone, Default, PartialEq)]
pub struct EventInput {
    pub title: String,
    pub description: String,
    pub event_date: String,
    pub start_time: String,
    pub end_time: String,
    pub location: String,
    pub location_details: String,
    pub street: String,
    pub postal_code: String,
    pub city: String,
    pub latitude: Option<f64>,
    pub longitude: Option<f64>,
    pub max_participants: i64,
    pub cost_basis: String,
    pub is_published: bool,
}

const EVENT_COLUMNS: [&str; 15] = [
    "title",
    "description",
    "event_date",
    "start_time",
    "end_time",
    "location",
    "location_details",
    "street",
    "postal_code",
    "city",
    "latitude",
    "longitude",
    "max_participants",
    "cost_basis",
    "is_published",
];

fn event_values(i: &EventInput) -> Vec<Value> {
    vec![
        i.title.clone().into(),
        i.description.clone().into(),
        i.event_date.clone().into(),
        i.start_time.clone().into(),
        i.end_time.clone().into(),
        i.location.clone().into(),
        i.location_details.clone().into(),
        i.street.clone().into(),
        i.postal_code.clone().into(),
        i.city.clone().into(),
        i.latitude.map(Value::Real).unwrap_or(Value::Null),
        i.longitude.map(Value::Real).unwrap_or(Value::Null),
        i.max_participants.into(),
        i.cost_basis.clone().into(),
        (i.is_published as i64).into(),
    ]
}

pub fn slugify(value: &str) -> String {
    let lowered = value.to_lowercase().replace('ä', "ae").replace('ö', "oe").replace('ü', "ue").replace('ß', "ss");
    let mut out = String::new();
    let mut dash = false;

    for c in lowered.nfkd() {
        if c.is_ascii_lowercase() || c.is_ascii_digit() {
            out.push(c);
            dash = false;
        } else if !dash {
            out.push('-');
            dash = true;
        }
    }

    out.trim_matches('-').to_string()
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum SeatRefusal {
    Duplicate,
    Full,
}

#[derive(Debug, Clone)]
pub struct SeatTaken {
    pub registration: Registration,
    pub seats_taken: i64,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum StampColumn {
    ConfirmationSentAt,
    ReminderSentAt,
}

pub struct NewMessage<'a> {
    pub subject: &'a str,
    pub body: &'a str,
    pub recipients: i64,
    pub failed: i64,
}

impl Store {
    pub fn new(path: impl Into<String>) -> Self {
        Store { path: path.into(), conn: Mutex::new(None) }
    }

    /// An in-memory database for tests.
    pub fn memory() -> Self {
        Self::new(":memory:")
    }

    fn conn(&self) -> Result<MutexGuard<'_, Option<Connection>>> {
        let mut guard = self.conn.lock().unwrap_or_else(|e| e.into_inner());

        if guard.is_none() {
            *guard = Some(open_database(&self.path)?);
        }

        Ok(guard)
    }

    /// Runs `f` on the open connection.
    pub fn with<T>(&self, f: impl FnOnce(&Connection) -> Result<T>) -> Result<T> {
        let guard = self.conn()?;

        f(guard.as_ref().expect("opened"))
    }

    /* ── Events ─────────────────────────────────────────────────────────── */

    pub fn event_by_id(&self, id: &str) -> Result<Option<Event>> {
        self.with(|c| event_by(c, "id", id))
    }

    pub fn event_by_slug(&self, slug: &str) -> Result<Option<Event>> {
        self.with(|c| event_by(c, "slug", slug))
    }

    pub fn list_events(&self, filter: &EventFilter) -> Result<Vec<Event>> {
        let mut sql = event_sql();
        let mut values: Vec<Value> = Vec::new();

        if let Some(from) = &filter.from {
            sql.push_str(" and e.event_date >= ?");
            values.push(from.clone().into());
        }

        if let Some(before) = &filter.before {
            sql.push_str(" and e.event_date < ?");
            values.push(before.clone().into());
        }

        if let Some(published) = filter.published {
            sql.push_str(" and e.is_published = ?");
            values.push((published as i64).into());
        }

        sql.push_str(&format!(" order by e.event_date {}, e.start_time limit ?", if filter.newest_first { "desc" } else { "asc" }));
        values.push(filter.limit.unwrap_or(500).into());

        self.with(|c| {
            let mut stmt = c.prepare(&sql)?;
            let rows = stmt.query_map(params_from_iter(values), event_from)?;

            rows.collect()
        })
    }

    /// "maennerkreis-2026-11-12", with a counter when that is taken (by any row, deleted ones included).
    fn free_slug(c: &Connection, title: &str, day: &str) -> Result<String> {
        let base_title = slugify(title);
        let base = format!("{}-{day}", if base_title.is_empty() { "termin" } else { &base_title });
        let taken = |slug: &str| -> Result<bool> {
            Ok(c.query_row("select 1 from events where slug = ?1", [slug], |_| Ok(())).optional()?.is_some())
        };
        let mut slug = base.clone();
        let mut n = 2;

        while taken(&slug)? {
            slug = format!("{base}-{n}");
            n += 1;
        }

        Ok(slug)
    }

    /// A new event; its address (slug) is set once and never changes, so links in mails keep working.
    pub fn create_event(&self, input: &EventInput) -> Result<Event> {
        self.with(|c| {
            let id = new_id();
            let now = now_iso();
            let slug = Self::free_slug(c, &input.title, &input.event_date)?;
            let mut values: Vec<Value> = vec![id.clone().into(), slug.into()];

            values.extend(event_values(input));
            values.push(now.clone().into());
            values.push(now.into());

            c.execute(
                &format!(
                    "insert into events (id, slug, {}, created_at, updated_at) values (?, ?, {}, ?, ?)",
                    EVENT_COLUMNS.join(", "),
                    vec!["?"; EVENT_COLUMNS.len()].join(", ")
                ),
                params_from_iter(values),
            )?;

            Ok(event_by(c, "id", &id)?.expect("inserted"))
        })
    }

    pub fn update_event(&self, id: &str, input: &EventInput) -> Result<()> {
        let mut values = event_values(input);

        values.push(now_iso().into());
        values.push(id.to_string().into());

        self.with(|c| {
            c.execute(
                &format!(
                    "update events set {}, updated_at = ? where id = ?",
                    EVENT_COLUMNS.iter().map(|col| format!("{col} = ?")).collect::<Vec<_>>().join(", ")
                ),
                params_from_iter(values),
            )
            .map(|_| ())
        })
    }

    pub fn set_event_published(&self, id: &str, published: bool) -> Result<()> {
        self.with(|c| {
            c.execute("update events set is_published = ?1, updated_at = ?2 where id = ?3", params![published as i64, now_iso(), id])
                .map(|_| ())
        })
    }

    /// Removes the event for good, with its registrations and messages.
    pub fn delete_event(&self, id: &str) -> Result<()> {
        self.with(|c| {
            c.execute("delete from events where id = ?1", [id])?;
            delete_orphan_participants(c)
        })
    }

    /* ── Registrations ──────────────────────────────────────────────────── */

    /// Everyone on an evening's list: seats first, then by name.
    pub fn registrations_of(&self, event_id: &str) -> Result<Vec<Registration>> {
        self.with(|c| {
            let mut stmt = c.prepare(&format!(
                "{REGISTRATION} and r.event_id = ?1 order by r.status in ('registered', 'attended') desc, p.first_name collate nocase, p.last_name collate nocase"
            ))?;
            let rows = stmt.query_map([event_id], registration_from)?;

            rows.collect()
        })
    }

    pub fn registration_by_id(&self, id: &str) -> Result<Option<Registration>> {
        self.with(|c| registration_by_id(c, id))
    }

    /// Takes a seat, in one transaction: the count and the insert cannot be parted by
    /// another sign-up. A cancelled registration of the same person is taken up again
    /// (one row per person and evening). `overbook` lets the host seat someone on a full evening.
    pub fn take_seat(&self, event_id: &str, person: &Person, overbook: bool) -> Result<std::result::Result<SeatTaken, SeatRefusal>> {
        let mut guard = self.conn()?;
        let c = guard.as_mut().expect("opened");
        let tx = c.transaction()?;
        let result = take_seat_in(&tx, event_id, person, overbook)?;

        tx.commit()?;

        Ok(result)
    }

    /// Cancels (frees the seat) or reinstates a registration.
    pub fn set_registration_status(&self, id: &str, cancelled: bool) -> Result<()> {
        let now = now_iso();

        self.with(|c| {
            if cancelled {
                c.execute(
                    "update registrations set status = 'cancelled', cancelled_at = ?1, updated_at = ?2 where id = ?3",
                    params![now, now, id],
                )?;
            } else {
                c.execute(
                    "update registrations set status = 'registered', cancelled_at = null, registered_at = coalesce(registered_at, ?1), updated_at = ?2 where id = ?3",
                    params![now, now, id],
                )?;
            }

            Ok(())
        })
    }

    pub fn set_registration_note(&self, id: &str, note: &str) -> Result<()> {
        self.with(|c| {
            c.execute("update registrations set note = ?1, updated_at = ?2 where id = ?3", params![note, now_iso(), id]).map(|_| ())
        })
    }

    pub fn stamp_registration(&self, id: &str, column: StampColumn, at: &str) -> Result<()> {
        let col = match column {
            StampColumn::ConfirmationSentAt => "confirmation_sent_at",
            StampColumn::ReminderSentAt => "reminder_sent_at",
        };

        self.with(|c| c.execute(&format!("update registrations set {col} = ?1 where id = ?2"), params![at, id]).map(|_| ()))
    }

    pub fn delete_registration(&self, id: &str) -> Result<()> {
        self.with(|c| {
            c.execute("delete from registrations where id = ?1", [id])?;
            delete_orphan_participants(c)
        })
    }

    /// Deletes every registration of events before `day`; returns how many.
    pub fn delete_registrations_before(&self, day: &str) -> Result<usize> {
        self.with(|c| {
            let n = c.execute(
                "delete from registrations where event_id in (select id from events where substr(event_date, 1, 10) < ?1)",
                [day],
            )?;

            delete_orphan_participants(c)?;

            Ok(n)
        })
    }

    /* ── People ─────────────────────────────────────────────────────────── */

    /// Everyone, by name; `search` matches name, address or phone.
    pub fn list_participants(&self, search: &str) -> Result<Vec<Participant>> {
        let term = format!("%{}%", search.trim().replace(['%', '_'], ""));

        self.with(|c| {
            let mut stmt = c.prepare(&format!(
                "{PARTICIPANT} where (p.first_name || ' ' || p.last_name) like ?1 or p.email like ?1 or p.phone like ?1 order by p.first_name collate nocase, p.last_name collate nocase"
            ))?;
            let rows = stmt.query_map([term], participant_from)?;

            rows.collect()
        })
    }

    pub fn participant_by_id(&self, id: &str) -> Result<Option<Participant>> {
        self.with(|c| c.query_row(&format!("{PARTICIPANT} where p.id = ?1"), [id], participant_from).optional())
    }

    /// False when the address already belongs to someone else.
    pub fn update_participant(&self, id: &str, person: &Person) -> Result<bool> {
        self.with(|c| {
            if c.query_row("select 1 from participants where email = ?1 and id <> ?2", [&person.email, id], |_| Ok(()))
                .optional()?
                .is_some()
            {
                return Ok(false);
            }

            c.execute(
                "update participants set first_name = ?1, last_name = ?2, email = ?3, phone = ?4, updated_at = ?5 where id = ?6",
                params![person.first_name, person.last_name, person.email, person.phone, now_iso(), id],
            )?;

            Ok(true)
        })
    }

    /// Removes a person and every registration of theirs.
    pub fn delete_participant(&self, id: &str) -> Result<()> {
        self.with(|c| c.execute("delete from participants where id = ?1", [id]).map(|_| ()))
    }

    /// A person's registrations with their evenings, newest first.
    pub fn registrations_of_participant(&self, participant_id: &str) -> Result<Vec<(Registration, Event)>> {
        self.with(|c| {
            let mut stmt = c.prepare(&format!("{REGISTRATION} and r.participant_id = ?1"))?;
            let regs: Vec<Registration> = stmt.query_map([participant_id], registration_from)?.collect::<Result<_>>()?;
            let mut out = Vec::new();

            for r in regs {
                if let Some(e) = event_by(c, "id", &r.event_id)? {
                    out.push((r, e));
                }
            }

            out.sort_by(|a, b| b.1.event_date.cmp(&a.1.event_date));

            Ok(out)
        })
    }

    /* ── Voices ─────────────────────────────────────────────────────────── */

    /// Published voices, in curated order, newest first.
    pub fn published_testimonials(&self, limit: i64) -> Result<Vec<Testimonial>> {
        self.with(|c| {
            let mut stmt = c.prepare(
                "select quote, author_name, role from testimonials where deleted is null and is_published = 1 order by sort_order, coalesce(published_at, created_at) desc limit ?1",
            )?;
            let rows = stmt.query_map([limit], |r| {
                let author: String = r.get(1)?;
                let role: String = r.get(2)?;

                Ok(Testimonial {
                    quote: r.get(0)?,
                    author: Some(author.trim().to_string()).filter(|s| !s.is_empty()),
                    role: Some(role.trim().to_string()).filter(|s| !s.is_empty()),
                })
            })?;

            rows.collect()
        })
    }

    /// Every voice for the back office: the waiting ones first, then newest first.
    pub fn list_testimonials(&self) -> Result<Vec<TestimonialRecord>> {
        self.with(|c| {
            let mut stmt = c.prepare(
                "select id, quote, author_name, role, is_published, published_at, created_at from testimonials where deleted is null order by is_published, created_at desc",
            )?;
            let rows = stmt.query_map([], |r| {
                Ok(TestimonialRecord {
                    id: r.get(0)?,
                    quote: r.get(1)?,
                    author_name: r.get(2)?,
                    role: r.get(3)?,
                    is_published: r.get::<_, i64>(4)? != 0,
                    published_at: r.get(5)?,
                    created_at: r.get(6)?,
                })
            })?;

            rows.collect()
        })
    }

    pub fn create_testimonial(&self, quote: &str, name: &str, role: &str, published: bool) -> Result<String> {
        let id = new_id();
        let now = now_iso();

        self.with(|c| {
            c.execute(
                "insert into testimonials (id, quote, author_name, role, is_published, published_at, created_at, updated_at) values (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8)",
                params![id, quote, name, role, published as i64, published.then(|| now.clone()), now, now],
            )
        })?;

        Ok(id)
    }

    pub fn update_testimonial(&self, id: &str, quote: &str, name: &str, role: &str) -> Result<()> {
        self.with(|c| {
            c.execute(
                "update testimonials set quote = ?1, author_name = ?2, role = ?3, updated_at = ?4 where id = ?5",
                params![quote, name, role, now_iso(), id],
            )
            .map(|_| ())
        })
    }

    pub fn set_testimonial_published(&self, id: &str, published: bool) -> Result<()> {
        let now = now_iso();

        self.with(|c| {
            c.execute(
                "update testimonials set is_published = ?1, published_at = case when ?1 = 1 then coalesce(published_at, ?2) else published_at end, updated_at = ?2 where id = ?3",
                params![published as i64, now, id],
            )
            .map(|_| ())
        })
    }

    pub fn delete_testimonial(&self, id: &str) -> Result<()> {
        self.with(|c| c.execute("delete from testimonials where id = ?1", [id]).map(|_| ()))
    }

    /* ── Messages to an evening ─────────────────────────────────────────── */

    pub fn log_event_message(&self, event_id: &str, m: &NewMessage) -> Result<()> {
        self.with(|c| {
            c.execute(
                "insert into event_messages (id, event_id, subject, body, recipients, failed, sent_at) values (?1, ?2, ?3, ?4, ?5, ?6, ?7)",
                params![new_id(), event_id, m.subject, m.body, m.recipients, m.failed, now_iso()],
            )
            .map(|_| ())
        })
    }

    pub fn messages_of(&self, event_id: &str) -> Result<Vec<EventMessage>> {
        self.with(|c| {
            let mut stmt = c.prepare(
                "select id, subject, body, recipients, failed, sent_at from event_messages where event_id = ?1 order by sent_at desc",
            )?;
            let rows = stmt.query_map([event_id], |r| {
                Ok(EventMessage {
                    id: r.get(0)?,
                    subject: r.get(1)?,
                    body: r.get(2)?,
                    recipients: r.get(3)?,
                    failed: r.get(4)?,
                    sent_at: r.get(5)?,
                })
            })?;

            rows.collect()
        })
    }

    /* ── Sessions and small state ───────────────────────────────────────── */

    pub fn insert_session(&self, token_hash: &str, expires_at: &str) -> Result<()> {
        let now = now_iso();

        self.with(|c| {
            c.execute("delete from admin_sessions where expires_at < ?1", [&now])?;
            c.execute(
                "insert into admin_sessions (token_hash, expires_at, created_at) values (?1, ?2, ?3)",
                params![token_hash, expires_at, now],
            )
            .map(|_| ())
        })
    }

    pub fn session_exists(&self, token_hash: &str) -> Result<bool> {
        self.with(|c| {
            Ok(c.query_row(
                "select 1 from admin_sessions where token_hash = ?1 and expires_at > ?2",
                params![token_hash, now_iso()],
                |_| Ok(()),
            )
            .optional()?
            .is_some())
        })
    }

    pub fn delete_session(&self, token_hash: &str) -> Result<()> {
        self.with(|c| c.execute("delete from admin_sessions where token_hash = ?1", [token_hash]).map(|_| ()))
    }

    pub fn get_meta(&self, key: &str) -> Result<Option<String>> {
        self.with(|c| c.query_row("select value from meta where key = ?1", [key], |r| r.get(0)).optional())
    }

    pub fn set_meta(&self, key: &str, value: &str) -> Result<()> {
        self.with(|c| {
            c.execute("insert into meta (key, value) values (?1, ?2) on conflict (key) do update set value = excluded.value", [key, value])
                .map(|_| ())
        })
    }

    /// Whether the database answers a real read (the health probe).
    pub fn database_answers(&self) -> bool {
        match self.list_events(&EventFilter { limit: Some(1), ..Default::default() }) {
            Ok(_) => true,
            Err(err) => {
                tracing::error!("[health] database unavailable {err}");
                false
            }
        }
    }
}

fn event_by(c: &Connection, column: &str, value: &str) -> Result<Option<Event>> {
    c.query_row(&format!("{} and e.{column} = ?1", event_sql()), [value], event_from).optional()
}

fn registration_by_id(c: &Connection, id: &str) -> Result<Option<Registration>> {
    c.query_row(&format!("{REGISTRATION} and r.id = ?1"), [id], registration_from).optional()
}

/// A person nobody is registered as any more holds no data here.
fn delete_orphan_participants(c: &Connection) -> Result<()> {
    c.execute("delete from participants where id not in (select participant_id from registrations)", [])?;

    Ok(())
}

/// The person with this address, created or brought up to date with what was typed.
fn upsert_participant(c: &Connection, person: &Person) -> Result<String> {
    let now = now_iso();
    let existing: Option<String> = c.query_row("select id from participants where email = ?1", [&person.email], |r| r.get(0)).optional()?;

    if let Some(id) = existing {
        c.execute(
            "update participants set first_name = ?1, last_name = ?2, phone = case when ?3 = '' then phone else ?3 end, updated_at = ?4 where id = ?5",
            params![person.first_name, person.last_name, person.phone, now, id],
        )?;

        return Ok(id);
    }

    let id = new_id();

    c.execute(
        "insert into participants (id, first_name, last_name, email, phone, created_at, updated_at) values (?1, ?2, ?3, ?4, ?5, ?6, ?7)",
        params![id, person.first_name, person.last_name, person.email, person.phone, now, now],
    )?;

    Ok(id)
}

fn take_seat_in(c: &Connection, event_id: &str, person: &Person, overbook: bool) -> Result<std::result::Result<SeatTaken, SeatRefusal>> {
    let Some(event) = event_by(c, "id", event_id)? else {
        return Ok(Err(SeatRefusal::Full));
    };
    let known: Option<String> = c.query_row("select id from participants where email = ?1", [&person.email], |r| r.get(0)).optional()?;
    let existing: Option<(String, String, Option<String>)> = match &known {
        Some(pid) => c
            .query_row(
                "select id, status, deleted from registrations where participant_id = ?1 and event_id = ?2",
                [pid, &event_id.to_string()],
                |r| Ok((r.get(0)?, r.get(1)?, r.get(2)?)),
            )
            .optional()?,
        None => None,
    };

    if let Some((_, status, None)) = &existing
        && holds_a_seat(status)
    {
        return Ok(Err(SeatRefusal::Duplicate));
    }

    if event.is_full && !overbook {
        return Ok(Err(SeatRefusal::Full));
    }

    let participant_id = upsert_participant(c, person)?;
    let now = now_iso();
    let id = match &existing {
        Some((id, _, _)) => {
            c.execute(
                "update registrations set status = 'registered', registered_at = ?1, cancelled_at = null, confirmation_sent_at = null, reminder_sent_at = null, deleted = null, updated_at = ?1 where id = ?2",
                params![now, id],
            )?;
            id.clone()
        }
        None => {
            let id = new_id();

            c.execute(
                "insert into registrations (id, participant_id, event_id, status, registered_at, created_at, updated_at) values (?1, ?2, ?3, 'registered', ?4, ?4, ?4)",
                params![id, participant_id, event_id, now],
            )?;
            id
        }
    };

    Ok(Ok(SeatTaken { registration: registration_by_id(c, &id)?.expect("inserted"), seats_taken: event.seats_taken + 1 }))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn slugs() {
        assert_eq!(slugify("Männerkreis: Frühling & Feuer"), "maennerkreis-fruehling-feuer");
        assert_eq!(slugify("Café"), "cafe");
        assert_eq!(slugify("!!!"), "");
    }
}

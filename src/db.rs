//! The site's one database: a SQLite file opened on first use. `ensure_schema` creates
//! what is missing and adds columns a file from the first back office lacks, so that
//! file (`mens-circle.db`) is taken over as it is. Ids are UUID text, timestamps
//! ISO-8601 UTC, an event's day "YYYY-MM-DD" in Berlin, booleans integers.
use std::path::Path;

use rusqlite::Connection;

const TABLES: &str = "
create table if not exists events (
  id text primary key,
  title text not null,
  slug text not null,
  description text not null default '',
  event_date text not null,
  start_time text not null default '',
  end_time text not null default '',
  location text not null default '',
  location_details text not null default '',
  street text not null default '',
  postal_code text not null default '',
  city text not null default '',
  latitude real,
  longitude real,
  max_participants integer not null default 8,
  cost_basis text not null default '',
  is_published integer not null default 0,
  deleted text,
  created_at text not null,
  updated_at text not null
);
create table if not exists participants (
  id text primary key,
  first_name text not null default '',
  last_name text not null default '',
  email text not null,
  phone text not null default '',
  created_at text not null,
  updated_at text not null
);
create table if not exists registrations (
  id text primary key,
  participant_id text not null references participants(id) on delete cascade,
  event_id text not null references events(id) on delete cascade,
  status text not null,
  registered_at text,
  cancelled_at text,
  confirmation_sent_at text,
  reminder_sent_at text,
  note text not null default '',
  deleted text,
  created_at text not null,
  updated_at text not null
);
create table if not exists testimonials (
  id text primary key,
  quote text not null,
  author_name text not null default '',
  email text not null default '',
  role text not null default '',
  is_published integer not null default 0,
  published_at text,
  sort_order integer not null default 0,
  deleted text,
  created_at text not null,
  updated_at text not null
);
create table if not exists admin_sessions (
  token_hash text primary key,
  expires_at text not null,
  created_at text not null
);
create table if not exists event_messages (
  id text primary key,
  event_id text not null references events(id) on delete cascade,
  subject text not null,
  body text not null,
  recipients integer not null default 0,
  failed integer not null default 0,
  sent_at text not null
);
create table if not exists meta (
  key text primary key,
  value text not null
);
";

/// Columns a database from the first back office may lack.
const COLUMNS: [(&str, &str, &str); 8] = [
    ("registrations", "note", "text not null default ''"),
    ("registrations", "confirmation_sent_at", "text"),
    ("registrations", "reminder_sent_at", "text"),
    ("registrations", "deleted", "text"),
    ("events", "deleted", "text"),
    ("testimonials", "deleted", "text"),
    ("testimonials", "published_at", "text"),
    ("testimonials", "sort_order", "integer not null default 0"),
];

const INDEXES: &str = "
create unique index if not exists idx_events_slug on events (slug);
create index if not exists idx_events_date on events (event_date);
create unique index if not exists idx_participants_email on participants (email);
create unique index if not exists idx_registrations_participant_event on registrations (participant_id, event_id);
create index if not exists idx_registrations_event on registrations (event_id);
create index if not exists idx_event_messages_event on event_messages (event_id);
";

pub fn ensure_schema(conn: &Connection) -> rusqlite::Result<()> {
    conn.execute_batch(TABLES)?;

    for (table, column, definition) in COLUMNS {
        let mut stmt = conn.prepare("select name from pragma_table_info(?1)")?;
        let columns: Vec<String> = stmt.query_map([table], |r| r.get(0))?.collect::<Result<_, _>>()?;

        if !columns.is_empty() && !columns.iter().any(|c| c == column) {
            conn.execute_batch(&format!("alter table {table} add column {column} {definition}"))?;
        }
    }

    conn.execute_batch(INDEXES)
}

/// Opens (and creates) a database file, or `:memory:` for tests.
pub fn open_database(path: &str) -> rusqlite::Result<Connection> {
    if path != ":memory:" {
        if let Some(dir) = Path::new(path).parent().filter(|d| !d.as_os_str().is_empty()) {
            let _ = std::fs::create_dir_all(dir);
        }
    }

    let conn = Connection::open(path)?;

    conn.execute_batch("pragma journal_mode = WAL; pragma foreign_keys = ON; pragma busy_timeout = 5000;")?;
    ensure_schema(&conn)?;

    Ok(conn)
}

pub fn new_id() -> String {
    uuid::Uuid::new_v4().to_string()
}

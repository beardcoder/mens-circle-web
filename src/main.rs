//! The production server: one process serves the pages, the forms, the back office
//! and the static files, runs the reminders and the retention, and stops cleanly on
//! SIGTERM (Coolify) or SIGINT.
use std::net::SocketAddr;
use std::time::Duration;

use mens_circle::app::App;
use mens_circle::web;
use tokio::net::TcpListener;
use tracing_subscriber::EnvFilter;

/// How long in-flight requests may take to finish after a stop signal.
const SHUTDOWN_TIMEOUT: Duration = Duration::from_secs(60);

async fn stop_signal() {
    let ctrl_c = async {
        let _ = tokio::signal::ctrl_c().await;
    };
    #[cfg(unix)]
    let term = async {
        if let Ok(mut s) = tokio::signal::unix::signal(tokio::signal::unix::SignalKind::terminate()) {
            s.recv().await;
        }
    };
    #[cfg(not(unix))]
    let term = std::future::pending::<()>();

    tokio::select! {
        () = ctrl_c => {},
        () = term => {},
    }

    tracing::info!("stopping");
    tokio::spawn(async {
        tokio::time::sleep(SHUTDOWN_TIMEOUT).await;
        std::process::exit(1);
    });
}

/// `mens-circle healthcheck`: the image's HEALTHCHECK without curl or wget. Exits 0
/// when `/health` on this machine answers 200.
fn healthcheck() -> ! {
    use std::io::{Read, Write};

    let port = std::env::var("PORT").unwrap_or_else(|_| "8090".into());
    let ok = std::net::TcpStream::connect(("127.0.0.1", port.parse::<u16>().unwrap_or(8090)))
        .and_then(|mut stream| {
            stream.set_read_timeout(Some(Duration::from_secs(5)))?;
            stream.write_all(b"GET /health HTTP/1.1\r\nHost: 127.0.0.1\r\nConnection: close\r\n\r\n")?;

            let mut head = [0u8; 12];

            stream.read_exact(&mut head)?;

            Ok(head.starts_with(b"HTTP/1.1 200"))
        })
        .unwrap_or(false);

    std::process::exit(if ok { 0 } else { 1 })
}

/// `mens-circle hash-password`: reads a password from stdin and prints the argon2id
/// hash to put into `ADMIN_PASSWORD`.
fn hash_password() -> ! {
    let mut line = String::new();

    let _ = std::io::stdin().read_line(&mut line);

    let password = line.trim_end_matches(['\r', '\n']);

    if password.chars().count() < 12 {
        eprintln!("The password needs at least 12 characters.");
        std::process::exit(1);
    }

    match mens_circle::services::session::hash_password(password) {
        Some(hash) => {
            println!("{hash}");
            std::process::exit(0)
        }
        None => std::process::exit(1),
    }
}

#[tokio::main]
async fn main() -> std::io::Result<()> {
    if std::env::args().nth(1).as_deref() == Some("healthcheck") {
        healthcheck();
    }

    if std::env::args().nth(1).as_deref() == Some("hash-password") {
        hash_password();
    }

    // Colours only on a terminal: Coolify's log view shows escape codes as text.
    tracing_subscriber::fmt()
        .with_env_filter(EnvFilter::try_from_default_env().unwrap_or_else(|_| EnvFilter::new("info")))
        .with_ansi(std::io::IsTerminal::is_terminal(&std::io::stdout()))
        .init();

    let app = App::from_env();

    // Reminders every quarter hour, the retention once a Berlin day.
    mens_circle::services::scheduler::start_scheduler(app.clone());
    let address = format!("{}:{}", app.config.host, app.config.port);
    let listener = TcpListener::bind(&address).await?;

    tracing::info!("Server listening on http://{}", listener.local_addr()?);

    axum::serve(listener, web::router(app).into_make_service_with_connect_info::<SocketAddr>()).with_graceful_shutdown(stop_signal()).await
}

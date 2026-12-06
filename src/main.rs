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

#[tokio::main]
async fn main() -> std::io::Result<()> {
    tracing_subscriber::fmt().with_env_filter(EnvFilter::try_from_default_env().unwrap_or_else(|_| EnvFilter::new("info"))).init();

    let app = App::from_env();
    let address = format!("{}:{}", app.config.host, app.config.port);
    let listener = TcpListener::bind(&address).await?;

    tracing::info!("Server listening on http://{}", listener.local_addr()?);

    axum::serve(listener, web::router(app).into_make_service_with_connect_info::<SocketAddr>()).with_graceful_shutdown(stop_signal()).await
}

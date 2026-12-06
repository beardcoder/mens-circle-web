//! What every response gets, whatever the page: static files, security headers, the
//! origin check, the back office's door, redirects and the health probe.
mod common;

use axum::http::StatusCode;
use common::site;

#[tokio::test]
async fn health_answers_while_the_database_does() {
    let site = site();
    let ok = site.get("/health").await;

    assert_eq!(ok.status, StatusCode::OK);
    assert_eq!(ok.body, "ok");
    assert_eq!(ok.header("cache-control"), "no-store");

    site.app.store.with(|c| c.execute_batch("alter table events rename column event_date to event_date_gone")).unwrap();

    let broken = site.get("/health").await;

    assert_eq!(broken.status, StatusCode::SERVICE_UNAVAILABLE);
}

#[tokio::test]
async fn security_headers_on_every_response() {
    let site = site();
    let res = site.get("/robots.txt").await;

    assert_eq!(res.status, StatusCode::OK);
    assert!(res.all("content-security-policy").iter().any(|p| p.contains("frame-ancestors 'none'")));
    assert_eq!(res.header("x-content-type-options"), "nosniff");
    assert_eq!(res.header("x-frame-options"), "DENY");
    assert_eq!(res.header("referrer-policy"), "strict-origin-when-cross-origin");
    assert!(res.header("permissions-policy").contains("camera=()"));
}

#[tokio::test]
async fn static_files_revalidate_and_hashed_assets_are_immutable() {
    let site = site();
    let favicon = site.get("/favicon.svg").await;

    assert_eq!(favicon.header("cache-control"), "public, max-age=0");
    assert_eq!(favicon.header("content-type"), "image/svg+xml");

    let again = site.get_with("/favicon.svg", &[("if-none-match", favicon.header("etag"))]).await;

    assert_eq!(again.status, StatusCode::NOT_MODIFIED);

    let css = site.get(mens_circle::web::assets::url("site.css")).await;

    assert_eq!(css.status, StatusCode::OK);
    assert_eq!(css.header("cache-control"), "public, max-age=31536000, immutable");
}

#[tokio::test]
async fn retired_urls_and_trailing_slashes_redirect() {
    let site = site();

    for (from, to) in
        [("/events", "/event"), ("/events/abend", "/event/abend"), ("/home", "/"), ("/ueber-uns", "/#abend"), ("/event/", "/event")]
    {
        let res = site.get(from).await;

        assert_eq!(res.status, StatusCode::MOVED_PERMANENTLY, "{from}");
        assert_eq!(res.header("location"), to, "{from}");
    }
}

#[tokio::test]
async fn the_back_office_needs_a_session() {
    let site = site();

    for path in ["/admin", "/admin/termine", "/admin/teilnehmer"] {
        let res = site.get(path).await;

        assert_eq!(res.status, StatusCode::FOUND, "{path}");
        assert!(res.header("location").starts_with("/admin/login?weiter="), "{path}");
        assert_eq!(res.header("cache-control"), "private, no-store");
    }

    assert_eq!(site.post("/admin/termine/x", &[("intent", "unpublish")], "").await.status, StatusCode::UNAUTHORIZED);
    assert_eq!(site.post("/admin/termine/x", &[("intent", "unpublish")], "mk_session=forged").await.status, StatusCode::UNAUTHORIZED);
}

#[tokio::test]
async fn writes_from_elsewhere_are_refused() {
    let site = site();

    assert_eq!(site.post_from("/admin/login", &[("password", "x")], "", None).await.status, StatusCode::FORBIDDEN);
    assert_eq!(site.post_from("/admin/login", &[("password", "x")], "", Some("https://evil.example")).await.status, StatusCode::FORBIDDEN);
}

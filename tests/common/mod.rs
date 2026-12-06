//! The in-process site for the page checks: the router on an in-memory database and
//! a collecting mailer, requests sent without a socket.
#![allow(dead_code)]

use std::sync::{Arc, Mutex};

use axum::Router;
use axum::body::{Body, to_bytes};
use axum::http::{HeaderMap, Method, Request, StatusCode, header};
use mens_circle::app::{App, AppState};
use mens_circle::config::Config;
use mens_circle::services::mailer::Message;
use tower::ServiceExt;

pub const ORIGIN: &str = "https://mens-circle.de";
pub const ADMIN_PASSWORD: &str = "pages-check-password";

pub struct Site {
    pub app: AppState,
    pub router: Router,
    pub inbox: Arc<Mutex<Vec<Message>>>,
}

pub struct Reply {
    pub status: StatusCode,
    pub headers: HeaderMap,
    pub body: String,
}

impl Reply {
    pub fn header(&self, name: &str) -> &str {
        self.headers.get(name).and_then(|v| v.to_str().ok()).unwrap_or("")
    }

    /// Every value of a header that may repeat (the two CSPs).
    pub fn all(&self, name: &str) -> Vec<String> {
        self.headers.get_all(name).iter().filter_map(|v| v.to_str().ok()).map(String::from).collect()
    }
}

pub fn site() -> Site {
    let mut config = Config::for_tests();

    config.admin_password = ADMIN_PASSWORD.into();
    config.cancel_link_secret = "pages-check-secret-of-at-least-32-characters".into();

    let (app, inbox) = App::for_tests(config);

    Site { router: mens_circle::web::router(app.clone()), app, inbox }
}

impl Site {
    pub async fn send(&self, request: Request<Body>) -> Reply {
        let res = self.router.clone().oneshot(request).await.unwrap();
        let status = res.status();
        let headers = res.headers().clone();
        let body = to_bytes(res.into_body(), usize::MAX).await.unwrap();

        Reply { status, headers, body: String::from_utf8_lossy(&body).into_owned() }
    }

    pub async fn get(&self, path: &str) -> Reply {
        self.send(Request::get(path).header(header::HOST, "mens-circle.de").body(Body::empty()).unwrap()).await
    }

    pub async fn get_with(&self, path: &str, headers: &[(&str, &str)]) -> Reply {
        let mut request = Request::get(path).header(header::HOST, "mens-circle.de");

        for (k, v) in headers {
            request = request.header(*k, *v);
        }

        self.send(request.body(Body::empty()).unwrap()).await
    }

    /// A form POST from the site itself.
    pub async fn post(&self, path: &str, form: &[(&str, &str)], cookie: &str) -> Reply {
        self.post_from(path, form, cookie, Some(ORIGIN)).await
    }

    pub async fn post_from(&self, path: &str, form: &[(&str, &str)], cookie: &str, origin: Option<&str>) -> Reply {
        let body = form_urlencoded::Serializer::new(String::new()).extend_pairs(form).finish();
        let mut request = Request::builder()
            .method(Method::POST)
            .uri(path)
            .header(header::HOST, "mens-circle.de")
            .header(header::CONTENT_TYPE, "application/x-www-form-urlencoded");

        if let Some(origin) = origin {
            request = request.header(header::ORIGIN, origin);
        }

        if !cookie.is_empty() {
            request = request.header(header::COOKIE, cookie);
        }

        self.send(request.body(Body::from(body)).unwrap()).await
    }
}

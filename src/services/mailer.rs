//! Sends the site's mails over SMTP (`EMAIL_SMTP_*`, lettre). Without a host nothing
//! leaves: the mail is named in the log (never its address) and `deliver` answers
//! false. A failed mail is logged and never fails what caused it.
use std::future::Future;
use std::pin::Pin;
use std::sync::{Arc, Mutex};

use lettre::message::{Mailbox, MultiPart, header::ContentType};
use lettre::transport::smtp::authentication::Credentials;
use lettre::transport::smtp::client::{Tls, TlsParameters};
use lettre::{AsyncSmtpTransport, AsyncTransport, Tokio1Executor};

use crate::config::Config;

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct Message {
    pub to: String,
    pub subject: String,
    pub text: String,
    pub html: String,
}

pub type SendFuture = Pin<Box<dyn Future<Output = Result<(), String>> + Send>>;
pub type Transport = Arc<dyn Fn(Message) -> SendFuture + Send + Sync>;

pub struct Mailer {
    transport: Option<Transport>,
}

fn smtp(config: &Config) -> Result<Transport, String> {
    let host = config.smtp_host.clone();
    let mut builder = if config.smtp_port == 465 {
        AsyncSmtpTransport::<Tokio1Executor>::relay(&host).map_err(|e| e.to_string())?
    } else {
        let tls = TlsParameters::new(host.clone()).map_err(|e| e.to_string())?;

        AsyncSmtpTransport::<Tokio1Executor>::builder_dangerous(&host).tls(Tls::Opportunistic(tls))
    }
    .port(config.smtp_port);

    if !config.smtp_user.is_empty() {
        builder = builder.credentials(Credentials::new(config.smtp_user.clone(), config.smtp_pass.clone()));
    }

    let transport = Arc::new(builder.build());
    let from: Mailbox = config.smtp_from.parse().map_err(|e| format!("EMAIL_SMTP_FROM: {e}"))?;
    let reply_to: Option<Mailbox> = config.contact_email.parse().ok();

    Ok(Arc::new(move |m: Message| {
        let transport = transport.clone();
        let from = from.clone();
        let reply_to = reply_to.clone();

        Box::pin(async move {
            let mut builder = lettre::Message::builder().from(from).to(m.to.parse().map_err(|e| format!("to: {e}"))?).subject(m.subject);

            if let Some(r) = reply_to {
                builder = builder.reply_to(r);
            }

            let email = builder
                .multipart(MultiPart::alternative_plain_html(m.text, m.html))
                .map_err(|e| e.to_string())?;

            transport.send(email).await.map(|_| ()).map_err(|e| e.to_string())
        }) as SendFuture
    }))
}

impl Mailer {
    /// SMTP when a host is configured; otherwise a mailer that sends nothing.
    pub fn from_config(config: &Config) -> Self {
        if !config.smtp_configured() {
            return Mailer { transport: None };
        }

        match smtp(config) {
            Ok(t) => Mailer { transport: Some(t) },
            Err(err) => {
                tracing::error!("[mail] SMTP not usable: {err}");
                Mailer { transport: None }
            }
        }
    }

    pub fn disabled() -> Self {
        Mailer { transport: None }
    }

    /// For tests: a transport that collects every message.
    pub fn collecting() -> (Self, Arc<Mutex<Vec<Message>>>) {
        let sent = Arc::new(Mutex::new(Vec::new()));
        let inbox = sent.clone();
        let transport: Transport = Arc::new(move |m| {
            inbox.lock().unwrap().push(m);
            Box::pin(async { Ok(()) })
        });

        (Mailer { transport: Some(transport) }, sent)
    }

    pub fn with_transport(transport: Transport) -> Self {
        Mailer { transport: Some(transport) }
    }

    pub fn configured(&self) -> bool {
        self.transport.is_some()
    }

    /// True when the mail left.
    pub async fn deliver(&self, message: Message) -> bool {
        let Some(send) = &self.transport else {
            tracing::warn!("[mail] not sent, no SMTP configured: {}", message.subject);
            return false;
        };
        let subject = message.subject.clone();

        match send(message).await {
            Ok(()) => true,
            Err(err) => {
                tracing::error!("[mail] delivery failed {subject} {err}");
                false
            }
        }
    }
}

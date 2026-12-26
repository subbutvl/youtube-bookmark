//! Checks whether a saved link still answers, for the "Check for dead links" dialog.
//! Only the status line and headers are read; the body is never downloaded.

use serde::Serialize;

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct LinkCheck {
    /// The HTTP status of the last answer, when there was one.
    status: Option<u16>,
    /// Where the redirects ended.
    final_url: String,
    /// "dns" (the domain no longer exists), "connect", "timeout", "tls" or "other" when no answer came.
    failure: Option<String>,
    /// The error text, for the tooltip.
    error: Option<String>,
}

fn client() -> Result<reqwest::Client, String> {
    reqwest::Client::builder()
        .user_agent("Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Safari/537.36")
        .timeout(std::time::Duration::from_secs(15))
        .redirect(reqwest::redirect::Policy::limited(10))
        .build()
        .map_err(|e| e.to_string())
}

fn chain(e: &dyn std::error::Error) -> String {
    let mut out = e.to_string();
    let mut cur = e.source();
    while let Some(c) = cur {
        out.push_str(": ");
        out.push_str(&c.to_string());
        cur = c.source();
    }
    out
}

fn failure_kind(e: &reqwest::Error) -> &'static str {
    let text = chain(e).to_lowercase();
    if e.is_timeout() {
        "timeout"
    } else if text.contains("dns error") || text.contains("failed to lookup address") || text.contains("no such host") || text.contains("name or service not known") {
        "dns"
    } else if text.contains("certificate") || text.contains("tls") {
        "tls"
    } else if e.is_connect() {
        "connect"
    } else {
        "other"
    }
}

/// Some servers refuse HEAD or answer it wrongly, so those answers are tried again with GET.
fn retry_with_get(status: u16) -> bool {
    matches!(status, 400 | 403 | 404 | 405 | 406 | 429 | 500 | 501 | 503)
}

#[tauri::command]
pub async fn check_link(url: String) -> Result<LinkCheck, String> {
    let parsed = super::web_url(&url)?;
    let client = client()?;
    let accept = "text/html,application/xhtml+xml;q=0.9,*/*;q=0.5";
    let head = client.head(parsed.clone()).header("Accept", accept).send().await;
    let res = match head {
        Ok(r) if !retry_with_get(r.status().as_u16()) => Ok(r),
        // A DNS failure won't change with GET.
        Err(e) if failure_kind(&e) == "dns" => Err(e),
        _ => client.get(parsed).header("Accept", accept).header("Accept-Language", "en-US,en;q=0.9").send().await,
    };
    Ok(match res {
        Ok(r) => LinkCheck { status: Some(r.status().as_u16()), final_url: r.url().to_string(), failure: None, error: None },
        Err(e) => LinkCheck { status: None, final_url: url, failure: Some(failure_kind(&e).into()), error: Some(chain(&e)) },
    })
}

#[cfg(test)]
mod tests {
    #[test]
    fn retries_refused_heads() {
        assert!(super::retry_with_get(405));
        assert!(super::retry_with_get(404));
        assert!(!super::retry_with_get(200));
        assert!(!super::retry_with_get(410));
    }

    /// Run with LINKCHECK_NET=1 to try real sites.
    #[test]
    fn checks_real_links_when_asked() {
        if std::env::var("LINKCHECK_NET").is_err() {
            return;
        }
        let ok = tauri::async_runtime::block_on(super::check_link("https://github.com/".into())).unwrap();
        assert_eq!(ok.status, Some(200), "{:?} {:?}", ok.failure, ok.error);
        let gone = tauri::async_runtime::block_on(super::check_link("https://github.com/subbutvl/no-such-repo-here-0".into())).unwrap();
        assert_eq!(gone.status, Some(404));
    }
}

use super::*;
use std::collections::HashMap;
use std::io::{BufRead, BufReader, Read, Write};
use std::net::TcpListener;
use std::sync::Mutex;
use std::thread::JoinHandle;
use tokio::sync::oneshot;
use tokio::time::timeout;

const OK: &str = "HTTP/1.1 200 OK\r\nContent-Length: 8\r\nConnection: close\r\n\r\ncomplete";
const INTERRUPTED: &str =
    "HTTP/1.1 200 OK\r\nContent-Length: 100\r\nConnection: close\r\n\r\npartial";
const UNAVAILABLE: &str = "HTTP/1.1 503 Service Unavailable\r\nContent-Length: 0\r\n\r\n";
const GONE: &str = "HTTP/1.1 410 Gone\r\nContent-Length: 0\r\n\r\n";
const FORBIDDEN: &str = "HTTP/1.1 403 Forbidden\r\nContent-Length: 0\r\n\r\n";

fn state(dir: &Path) -> AppState {
    AppState {
        http: reqwest::Client::builder().no_proxy().build().unwrap(),
        cookies: Mutex::new(HashMap::new()),
        wbi: Mutex::new(None),
        settings: Mutex::new(Settings::default()),
        cancel: Mutex::new(HashMap::new()),
        download_sem: Mutex::new(Arc::new(tokio::sync::Semaphore::new(1))),
        user: Mutex::new(None),
        data_dir: dir.to_path_buf(),
    }
}

fn server(response: &'static str, stall: bool) -> (String, oneshot::Receiver<()>, JoinHandle<()>) {
    let listener = TcpListener::bind("127.0.0.1:0").unwrap();
    let url = format!("http://{}/media", listener.local_addr().unwrap());
    let (requested, request) = oneshot::channel();
    let server = std::thread::spawn(move || {
        let (mut socket, _) = listener.accept().unwrap();
        socket
            .set_read_timeout(Some(Duration::from_secs(5)))
            .unwrap();
        let mut reader = BufReader::new(&mut socket);
        loop {
            let mut line = Vec::new();
            assert!(reader.read_until(b'\n', &mut line).unwrap() > 0);
            if line == b"\r\n" {
                break;
            }
        }
        socket.write_all(response.as_bytes()).unwrap();
        let _ = requested.send(());
        if stall {
            // Wait for the downloader to close the request on cancellation.
            assert_eq!(socket.read(&mut [0]).unwrap(), 0);
        }
    });
    (url, request, server)
}

async fn stream(
    state: &AppState,
    urls: &[String],
    dest: &Path,
    cancel: &CancellationToken,
) -> Result<u64, String> {
    let reporter = Reporter {
        app: None,
        id: "test".into(),
    };
    download_stream(state, urls, dest, cancel, &reporter, "video", 0.0, 100.0).await
}

#[tokio::test]
async fn backup_replaces_an_interrupted_transfer_with_complete_bytes() {
    let dir = tempfile::tempdir().unwrap();
    let state = state(dir.path());
    let dest = dir.path().join("video.m4s");
    let cancel = CancellationToken::new();
    let (primary, _, primary_server) = server(INTERRUPTED, false);
    let (backup, _, backup_server) = server(OK, false);

    assert_eq!(
        stream(&state, &[primary, backup], &dest, &cancel)
            .await
            .unwrap(),
        8
    );
    assert_eq!(tokio::fs::read(&dest).await.unwrap(), b"complete");
    primary_server.join().unwrap();
    backup_server.join().unwrap();
}

#[tokio::test]
async fn failed_candidates_leave_no_partial_file() {
    let dir = tempfile::tempdir().unwrap();
    let state = state(dir.path());
    let dest = dir.path().join("video.m4s");
    let cancel = CancellationToken::new();
    let (primary, _, primary_server) = server(UNAVAILABLE, false);
    let (backup, _, backup_server) = server(INTERRUPTED, false);

    assert!(
        stream(&state, &[primary, backup], &dest, &cancel)
            .await
            .is_err()
    );
    assert!(!dest.exists());
    primary_server.join().unwrap();
    backup_server.join().unwrap();
}

#[tokio::test]
async fn cancel_while_waiting_for_headers_or_body() {
    for response in ["", INTERRUPTED] {
        let dir = tempfile::tempdir().unwrap();
        let state = state(dir.path());
        let dest = dir.path().join("video.m4s");
        let cancel = CancellationToken::new();
        let (url, request, server) = server(response, true);
        let urls = [url];

        let cancel_after_request = async {
            request.await.unwrap();
            if !response.is_empty() {
                while !tokio::fs::metadata(&dest)
                    .await
                    .is_ok_and(|metadata| metadata.len() > 0)
                {
                    tokio::time::sleep(Duration::from_millis(10)).await;
                }
            }
            cancel.cancel();
        };
        let (_, result) = timeout(Duration::from_secs(2), async {
            tokio::join!(cancel_after_request, stream(&state, &urls, &dest, &cancel))
        })
        .await
        .expect("cancellation should interrupt the pending response");

        assert_eq!(result.unwrap_err(), CANCELED);
        assert!(!dest.exists());
        server.join().unwrap();
    }
}

#[tokio::test]
async fn suggests_reparsing_gone_media_without_mislabeling_forbidden() {
    let dir = tempfile::tempdir().unwrap();
    let state = state(dir.path());
    let dest = dir.path().join("video.m4s");
    let cancel = CancellationToken::new();
    let (gone, _, gone_server) = server(GONE, false);
    let (forbidden, _, forbidden_server) = server(FORBIDDEN, false);

    let gone = stream(&state, &[gone], &dest, &cancel).await.unwrap_err();
    assert!(gone.contains("重新解析"), "{gone}");

    let forbidden = stream(&state, &[forbidden], &dest, &cancel)
        .await
        .unwrap_err();
    assert!(forbidden.contains("403"), "{forbidden}");
    assert!(!forbidden.contains("过期"), "{forbidden}");
    gone_server.join().unwrap();
    forbidden_server.join().unwrap();
}

#[tokio::test]
async fn cancel_a_queued_download_without_taking_the_next_slot() {
    let slots = Semaphore::new(1);
    let active = slots.acquire().await.unwrap();
    let cancel = CancellationToken::new();
    let waiting = acquire_download_slot(&slots, &cancel);
    tokio::pin!(waiting);
    assert!(futures_util::poll!(&mut waiting).is_pending());
    cancel.cancel();

    assert_eq!(waiting.await.unwrap_err(), CANCELED);
    drop(active);
    let next = CancellationToken::new();
    assert!(acquire_download_slot(&slots, &next).await.is_ok());
}

#[tokio::test]
async fn cancel_running_merge() {
    let dir = tempfile::tempdir().unwrap();
    let marker = dir.path().join("started");
    let (bin, args) = if cfg!(windows) {
        let marker = marker.to_string_lossy().replace('\'', "''");
        (
            "powershell.exe",
            vec![
                "-NoProfile".into(),
                "-NonInteractive".into(),
                "-Command".into(),
                format!("[IO.File]::WriteAllText('{marker}', 'ready'); Start-Sleep -Seconds 30"),
            ],
        )
    } else {
        (
            "sh",
            vec![
                "-c".into(),
                "printf ready > \"$1\"; exec sleep 30".into(),
                "merge-fixture".into(),
                marker.to_string_lossy().into_owned(),
            ],
        )
    };
    let settings = Settings {
        ffmpeg_path: bin.into(),
        ..Settings::default()
    };
    let cancel = CancellationToken::new();
    let cancel_after_start = async {
        while !marker.exists() {
            tokio::time::sleep(Duration::from_millis(20)).await;
        }
        cancel.cancel();
    };

    let (_, result) = timeout(Duration::from_secs(8), async {
        tokio::join!(cancel_after_start, run_ffmpeg(&settings, &args, &cancel))
    })
    .await
    .expect("canceling a merge should stop the child process promptly");
    assert_eq!(result.unwrap_err(), CANCELED);
}

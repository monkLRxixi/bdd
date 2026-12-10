use std::future::Future;
use std::path::{Path, PathBuf};
use std::process::Stdio;
use std::sync::Arc;
use std::time::{Duration, Instant};

use futures_util::StreamExt;
use serde::{Deserialize, Serialize};
use tauri::{AppHandle, Emitter};
use tokio::io::{AsyncReadExt, AsyncWriteExt};
use tokio::sync::{Semaphore, SemaphorePermit};
use tokio_util::sync::CancellationToken;

use crate::AppState;
use crate::bili;
use crate::settings::Settings;

pub const CANCELED: &str = "__canceled__";
static OUTPUT_LOCK: tokio::sync::Mutex<()> = tokio::sync::Mutex::const_new(());

fn default_kind() -> String {
    "video".to_string()
}

#[derive(Debug, Clone, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct DownloadRequest {
    pub id: String,
    pub bvid: String,
    pub cid: i64,
    pub title: String,
    pub part: String,
    pub page: u32,
    pub is_multi: bool,
    pub qn: u32,
    pub codec: String,
    /// dash | mp4
    pub mode: String,
    /// video | audio | cover
    #[serde(default = "default_kind")]
    pub kind: String,
    pub audio_id: Option<i64>,
    pub dir: String,
    pub save_cover: bool,
    pub cover: String,
    pub source_url: String,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ProgressPayload {
    pub id: String,
    /// downloading | merging | done | error | canceled
    pub status: String,
    /// video | audio | mp4 | cover | merge
    pub phase: String,
    pub received: u64,
    pub total: u64,
    pub percent: f64,
    /// bytes per second
    pub speed: u64,
    pub message: String,
    pub file: Option<String>,
}

pub struct Reporter {
    app: Option<AppHandle>,
    id: String,
}

impl Reporter {
    fn new(app: AppHandle, id: String) -> Self {
        Self { app: Some(app), id }
    }

    fn emit(
        &self,
        status: &str,
        phase: &str,
        received: u64,
        total: u64,
        percent: f64,
        speed: u64,
        message: &str,
        file: Option<String>,
    ) {
        let Some(app) = &self.app else { return };
        let _ = app.emit(
            "download:progress",
            ProgressPayload {
                id: self.id.clone(),
                status: status.to_string(),
                phase: phase.to_string(),
                received,
                total,
                percent: percent.clamp(0.0, 100.0),
                speed,
                message: message.to_string(),
                file,
            },
        );
    }
}

pub fn sanitize(name: &str) -> String {
    let cleaned: String = name
        .chars()
        .map(|c| match c {
            '<' | '>' | ':' | '"' | '/' | '\\' | '|' | '?' | '*' => ' ',
            c if (c as u32) < 0x20 => ' ',
            c => c,
        })
        .collect();
    let cleaned = cleaned.split_whitespace().collect::<Vec<_>>().join(" ");
    let mut trimmed = cleaned.trim_matches(|c| c == '.' || c == ' ').to_string();
    if trimmed.chars().count() > 90 {
        trimmed = trimmed.chars().take(90).collect();
    }
    if trimmed.is_empty() {
        "video".to_string()
    } else {
        trimmed
    }
}

fn unique_path(path: PathBuf) -> PathBuf {
    if path.symlink_metadata().is_err() {
        return path;
    }
    let parent = path.parent().map(|p| p.to_path_buf()).unwrap_or_default();
    let stem = path
        .file_stem()
        .map(|s| s.to_string_lossy().to_string())
        .unwrap_or_else(|| "video".to_string());
    let ext = path
        .extension()
        .map(|s| s.to_string_lossy().to_string())
        .unwrap_or_else(|| "mp4".to_string());
    let mut index = 1_u64;
    loop {
        let candidate = parent.join(format!("{stem} ({index}).{ext}"));
        if candidate.symlink_metadata().is_err() {
            return candidate;
        }
        index += 1;
    }
}

async fn until_canceled<T>(
    cancel: &CancellationToken,
    operation: impl Future<Output = T>,
) -> Result<T, String> {
    tokio::select! {
        biased;
        _ = cancel.cancelled() => Err(CANCELED.to_string()),
        result = operation => Ok(result),
    }
}

pub(crate) async fn acquire_download_slot<'a>(
    semaphore: &'a Semaphore,
    cancel: &CancellationToken,
) -> Result<SemaphorePermit<'a>, &'static str> {
    until_canceled(cancel, semaphore.acquire())
        .await
        .map_err(|_| CANCELED)?
        .map_err(|_| "下载队列不可用")
}

async fn publish(
    source: &Path,
    path: PathBuf,
    cancel: &CancellationToken,
) -> Result<PathBuf, String> {
    let _guard = until_canceled(cancel, OUTPUT_LOCK.lock()).await?;
    let dest = unique_path(path);
    tokio::fs::rename(source, &dest)
        .await
        .map_err(|e| format!("保存文件失败: {e}"))?;
    Ok(dest)
}

fn address_error(status: reqwest::StatusCode) -> String {
    use reqwest::StatusCode;

    match status {
        StatusCode::NOT_FOUND | StatusCode::GONE => {
            format!("下载地址已不可用（HTTP {status}），请返回首页重新解析视频")
        }
        StatusCode::UNAUTHORIZED | StatusCode::FORBIDDEN => {
            format!("下载地址拒绝访问（HTTP {status}），请检查登录状态和视频访问权限")
        }
        StatusCode::TOO_MANY_REQUESTS => {
            format!("下载请求受到限制（HTTP {status}），请稍后再试")
        }
        status if status.is_server_error() => {
            format!("下载服务暂时不可用（HTTP {status}），请稍后再试")
        }
        _ => format!("HTTP {status}"),
    }
}

fn ffmpeg_bin(settings: &Settings) -> String {
    let path = settings.ffmpeg_path.trim();
    if path.is_empty() {
        "ffmpeg".to_string()
    } else {
        path.to_string()
    }
}

#[cfg(windows)]
fn hide_console(cmd: &mut tokio::process::Command) {
    cmd.creation_flags(0x0800_0000);
}

#[cfg(not(windows))]
fn hide_console(_cmd: &mut tokio::process::Command) {}

async fn download_stream(
    state: &AppState,
    urls: &[String],
    dest: &Path,
    cancel: &CancellationToken,
    rep: &Reporter,
    phase: &str,
    from: f64,
    to: f64,
) -> Result<u64, String> {
    if urls.is_empty() {
        return Err("没有可用的下载地址，请返回首页重新解析视频".to_string());
    }

    let mut last_error = String::from("下载失败");
    for (index, url) in urls.iter().enumerate() {
        if cancel.is_cancelled() {
            return Err(CANCELED.to_string());
        }
        let attempt = async {
            let request = state
                .http
                .get(url)
                .header("Referer", "https://www.bilibili.com")
                .header("Cookie", bili::cookie_header(state))
                .send();
            let resp = until_canceled(cancel, request)
                .await?
                .map_err(|e| format!("连接失败: {}", e.without_url()))?;

            if !resp.status().is_success() {
                return Err(address_error(resp.status()));
            }

            let total = resp.content_length().unwrap_or(0);
            let mut file = tokio::fs::File::create(dest)
                .await
                .map_err(|e| format!("无法创建文件: {e}"))?;
            let mut stream = resp.bytes_stream();
            let mut received: u64 = 0;
            let mut last_tick = Instant::now();
            let mut last_bytes: u64 = 0;

            let transfer = async {
                while let Some(chunk) = until_canceled(cancel, stream.next()).await? {
                    let chunk = chunk.map_err(|e| format!("下载中断: {}", e.without_url()))?;
                    file.write_all(&chunk)
                        .await
                        .map_err(|e| format!("写入文件失败: {e}"))?;
                    received += chunk.len() as u64;

                    if last_tick.elapsed() >= Duration::from_millis(160) {
                        let seconds = last_tick.elapsed().as_secs_f64().max(0.001);
                        let speed = ((received - last_bytes) as f64 / seconds) as u64;
                        let percent = if total > 0 {
                            from + (to - from) * (received as f64 / total as f64)
                        } else {
                            from
                        };
                        rep.emit(
                            "downloading",
                            phase,
                            received,
                            total,
                            percent,
                            speed,
                            "",
                            None,
                        );
                        last_tick = Instant::now();
                        last_bytes = received;
                    }
                }
                Ok::<(), String>(())
            }
            .await;
            let flushed = file.flush().await;
            transfer?;
            flushed.map_err(|e| format!("写入文件失败: {e}"))?;
            rep.emit(
                "downloading",
                phase,
                received,
                total.max(received),
                to,
                0,
                "",
                None,
            );
            Ok::<u64, String>(received)
        }
        .await;

        match attempt {
            Ok(bytes) => return Ok(bytes),
            Err(err) => {
                let _ = tokio::fs::remove_file(dest).await;
                if err == CANCELED || cancel.is_cancelled() {
                    return Err(CANCELED.to_string());
                }
                last_error = format!("{err}（第 {} 个地址）", index + 1);
            }
        }
    }

    Err(last_error)
}

async fn fetch_cover(
    state: &AppState,
    url: &str,
    dest: &Path,
    cancel: &CancellationToken,
) -> Result<(), String> {
    let request = state
        .http
        .get(url)
        .header("Referer", "https://www.bilibili.com")
        .send();
    let resp = until_canceled(cancel, request)
        .await?
        .map_err(|e| e.without_url().to_string())?;
    if !resp.status().is_success() {
        return Err(address_error(resp.status()));
    }
    let bytes = until_canceled(cancel, resp.bytes())
        .await?
        .map_err(|e| e.without_url().to_string())?;
    tokio::fs::write(dest, &bytes)
        .await
        .map_err(|e| format!("写入封面失败: {e}"))
}

async fn run_ffmpeg(
    settings: &Settings,
    args: &[String],
    cancel: &CancellationToken,
) -> Result<(), String> {
    if cancel.is_cancelled() {
        return Err(CANCELED.to_string());
    }
    let bin = ffmpeg_bin(settings);
    let mut cmd = tokio::process::Command::new(&bin);
    cmd.args(args)
        .stdin(Stdio::null())
        .stdout(Stdio::null())
        .stderr(Stdio::piped())
        .kill_on_drop(true);
    hide_console(&mut cmd);

    let mut child = cmd
        .spawn()
        .map_err(|e| format!("无法启动 ffmpeg（{bin}）：{e}\n请在设置中填写正确的 ffmpeg 路径"))?;
    let mut stderr = child.stderr.take().ok_or("无法读取 ffmpeg 的错误输出")?;
    let mut errors = Vec::new();
    let result = until_canceled(cancel, async {
        tokio::try_join!(child.wait(), stderr.read_to_end(&mut errors))
    })
    .await;
    let (status, _) = match result {
        Ok(Ok(output)) => output,
        Ok(Err(err)) => {
            let _ = child.kill().await;
            return Err(format!("等待 ffmpeg 失败：{err}"));
        }
        Err(err) => {
            let _ = child.kill().await;
            return Err(err);
        }
    };
    if !status.success() {
        let stderr = String::from_utf8_lossy(&errors);
        let brief: String = stderr.chars().take(400).collect();
        return Err(format!("ffmpeg 执行失败：{brief}"));
    }
    Ok(())
}

fn pick_audio_any(dash: &bili::DashData, audio_id: Option<i64>) -> Result<bili::DashAudio, String> {
    audio_id
        .and_then(|id| dash.audios.iter().find(|a| a.id == id).cloned())
        .or_else(|| dash.audios.iter().max_by_key(|a| a.bandwidth).cloned())
        .ok_or_else(|| "没有可用的音频流，可能需要登录后重试".to_string())
}

async fn merge_av(
    settings: &Settings,
    video: &Path,
    audio: &Path,
    out: &Path,
    title: &str,
    source: &str,
    cancel: &CancellationToken,
) -> Result<(), String> {
    let args = vec![
        "-y".into(),
        "-loglevel".into(),
        "error".into(),
        "-i".into(),
        video.to_string_lossy().to_string(),
        "-i".into(),
        audio.to_string_lossy().to_string(),
        "-c".into(),
        "copy".into(),
        "-movflags".into(),
        "+faststart".into(),
        "-metadata".into(),
        format!("title={title}"),
        "-metadata".into(),
        format!("comment={source}"),
        out.to_string_lossy().to_string(),
    ];
    run_ffmpeg(settings, &args, cancel).await
}

async fn remux_audio(
    settings: &Settings,
    src: &Path,
    out: &Path,
    title: &str,
    source: &str,
    cancel: &CancellationToken,
) -> Result<(), String> {
    let args = vec![
        "-y".into(),
        "-loglevel".into(),
        "error".into(),
        "-i".into(),
        src.to_string_lossy().to_string(),
        "-vn".into(),
        "-c".into(),
        "copy".into(),
        "-metadata".into(),
        format!("title={title}"),
        "-metadata".into(),
        format!("comment={source}"),
        out.to_string_lossy().to_string(),
    ];
    run_ffmpeg(settings, &args, cancel).await
}

async fn concat_parts(
    settings: &Settings,
    parts: &[PathBuf],
    out: &Path,
    cancel: &CancellationToken,
) -> Result<(), String> {
    let list_path = out.with_extension("concat.txt");
    let mut content = String::new();
    for part in parts {
        let escaped = part
            .file_name()
            .ok_or("无法读取分段文件名")?
            .to_string_lossy()
            .replace('\\', "/")
            .replace('\'', "'\\''");
        content.push_str(&format!("file '{escaped}'\n"));
    }
    tokio::fs::write(&list_path, content)
        .await
        .map_err(|e| format!("写入临时列表失败: {e}"))?;

    let args = vec![
        "-y".into(),
        "-loglevel".into(),
        "error".into(),
        "-f".into(),
        "concat".into(),
        "-safe".into(),
        "0".into(),
        "-i".into(),
        list_path.to_string_lossy().to_string(),
        "-c".into(),
        "copy".into(),
        "-movflags".into(),
        "+faststart".into(),
        out.to_string_lossy().to_string(),
    ];
    let result = run_ffmpeg(settings, &args, cancel).await;
    let _ = tokio::fs::remove_file(&list_path).await;
    result
}

async fn run_inner(
    rep: &Reporter,
    state: &AppState,
    req: &DownloadRequest,
    cancel: &CancellationToken,
) -> Result<PathBuf, String> {
    if cancel.is_cancelled() {
        return Err(CANCELED.to_string());
    }
    let settings = state.settings.lock().unwrap().clone();

    let base_dir = if req.dir.trim().is_empty() {
        settings.download_dir.clone()
    } else {
        req.dir.clone()
    };
    let base = PathBuf::from(&base_dir);
    tokio::fs::create_dir_all(&base)
        .await
        .map_err(|e| format!("无法创建下载目录: {e}"))?;

    let kind = if req.kind.trim().is_empty() {
        "video"
    } else {
        req.kind.trim()
    };

    // A cover belongs to the whole video, so it lives next to the video folder
    // instead of inside it.
    let folder = if req.is_multi && kind != "cover" {
        base.join(sanitize(&req.title))
    } else {
        base.clone()
    };
    tokio::fs::create_dir_all(&folder)
        .await
        .map_err(|e| format!("无法创建目录: {e}"))?;
    // Keep incomplete files on the output volume, isolated from other tasks.
    let work = tempfile::Builder::new()
        .prefix(".bilidown-")
        .tempdir_in(&folder)
        .map_err(|e| format!("无法创建任务临时目录: {e}"))?;

    let stem = if req.is_multi {
        format!("P{:02} {}", req.page, sanitize(&req.part))
    } else {
        sanitize(&req.title)
    };
    let out = work.path().join("video.mp4");

    let source_url = if req.source_url.is_empty() {
        format!("https://www.bilibili.com/video/{}", req.bvid)
    } else {
        req.source_url.clone()
    };

    // A cover belongs to the whole video, so it is saved next to the video
    // folder instead of inside it, and it never needs a play url.
    if kind == "cover" {
        if req.cover.is_empty() {
            return Err("没有可用的封面地址".to_string());
        }
        rep.emit("downloading", "cover", 0, 0, 10.0, 0, "正在保存封面…", None);
        let cover = work.path().join("cover.jpg");
        fetch_cover(state, &req.cover, &cover, cancel).await?;
        let cover_path = publish(
            &cover,
            base.join(format!("{}.jpg", sanitize(&req.title))),
            cancel,
        )
        .await?;
        rep.emit("downloading", "cover", 0, 0, 100.0, 0, "封面已保存", None);
        return Ok(cover_path);
    }

    rep.emit(
        "downloading",
        "prepare",
        0,
        0,
        0.0,
        0,
        "正在获取播放地址…",
        None,
    );

    let media = if kind == "audio" {
        let dash =
            until_canceled(cancel, bili::fetch_dash(state, &req.bvid, req.cid, req.qn)).await??;
        let audio = pick_audio_any(&dash, req.audio_id)?;
        let mut urls = vec![audio.base_url.clone()];
        urls.extend(audio.backup_url.clone());

        let audio_temp = work.path().join("audio.m4s");
        download_stream(state, &urls, &audio_temp, cancel, rep, "audio", 0.0, 90.0).await?;

        rep.emit("merging", "merge", 0, 0, 94.0, 0, "正在封装音频…", None);
        let audio_out = work.path().join("audio.m4a");
        match remux_audio(
            &settings,
            &audio_temp,
            &audio_out,
            &req.title,
            &source_url,
            cancel,
        )
        .await
        {
            Ok(()) => (audio_out, "m4a"),
            Err(err) if err == CANCELED => return Err(err),
            // The DASH audio bytes are playable if ffmpeg is unavailable.
            Err(_) => (audio_temp, "m4a"),
        }
    } else if req.mode == "mp4" {
        let mp4 =
            until_canceled(cancel, bili::fetch_mp4(state, &req.bvid, req.cid, req.qn)).await??;
        let total_parts = mp4.parts.len();
        let mut downloaded_parts: Vec<PathBuf> = Vec::new();

        for (index, part) in mp4.parts.iter().enumerate() {
            let temp = work.path().join(format!("part{index}.m4s"));
            let from = 90.0 * (index as f64) / (total_parts as f64);
            let to = 90.0 * ((index + 1) as f64) / (total_parts as f64);
            download_stream(
                state,
                std::slice::from_ref(&part.url),
                &temp,
                cancel,
                rep,
                "mp4",
                from,
                to,
            )
            .await?;
            downloaded_parts.push(temp);
        }

        if downloaded_parts.len() == 1 {
            (downloaded_parts.remove(0), "mp4")
        } else {
            rep.emit("merging", "merge", 0, 0, 94.0, 0, "正在合并分段…", None);
            concat_parts(&settings, &downloaded_parts, &out, cancel).await?;
            (out, "mp4")
        }
    } else {
        let dash =
            until_canceled(cancel, bili::fetch_dash(state, &req.bvid, req.cid, req.qn)).await??;
        let (video, audio) = bili::pick_dash(&dash, req.qn, &req.codec, req.audio_id)?;

        let video_temp = work.path().join("video.m4s");
        let audio_temp = work.path().join("audio.m4s");

        let mut video_urls = vec![video.base_url.clone()];
        video_urls.extend(video.backup_url.clone());
        let mut audio_urls = vec![audio.base_url.clone()];
        audio_urls.extend(audio.backup_url.clone());

        download_stream(
            state,
            &video_urls,
            &video_temp,
            cancel,
            rep,
            "video",
            0.0,
            66.0,
        )
        .await?;

        download_stream(
            state,
            &audio_urls,
            &audio_temp,
            cancel,
            rep,
            "audio",
            66.0,
            92.0,
        )
        .await?;

        rep.emit("merging", "merge", 0, 0, 94.0, 0, "正在合并音视频…", None);
        merge_av(
            &settings,
            &video_temp,
            &audio_temp,
            &out,
            &req.title,
            &source_url,
            cancel,
        )
        .await?;
        (out, "mp4")
    };

    let cover_path = folder.join(format!("{stem}.jpg"));
    let cover = work.path().join("cover.jpg");
    let save_cover = if req.save_cover && !req.cover.is_empty() && !cover_path.exists() {
        rep.emit("downloading", "cover", 0, 0, 96.0, 0, "正在保存封面…", None);
        match fetch_cover(state, &req.cover, &cover, cancel).await {
            Ok(()) => true,
            Err(err) if err == CANCELED => return Err(err),
            Err(err) => {
                rep.emit(
                    "downloading",
                    "cover",
                    0,
                    0,
                    97.0,
                    0,
                    &format!("封面保存失败：{err}"),
                    None,
                );
                false
            }
        }
    } else {
        false
    };

    let (source, extension) = media;
    let file_path = publish(&source, folder.join(format!("{stem}.{extension}")), cancel).await?;
    if save_cover {
        // Once the media file has been published, report it as complete.
        let _ = publish(&cover, cover_path, cancel).await;
    }

    Ok(file_path)
}

pub fn notify_canceled(app: &AppHandle, id: &str) {
    Reporter::new(app.clone(), id.to_string()).emit(
        "canceled",
        "done",
        0,
        0,
        0.0,
        0,
        "已取消",
        None,
    );
}

pub fn notify_failed(app: &AppHandle, id: &str, error: &str) {
    Reporter::new(app.clone(), id.to_string()).emit("error", "error", 0, 0, 0.0, 0, error, None);
}

/// Tell the UI that a task is waiting for a free download slot.
pub fn notify_queued(app: &AppHandle, id: &str) {
    let reporter = Reporter {
        app: Some(app.clone()),
        id: id.to_string(),
    };
    reporter.emit(
        "queued",
        "queued",
        0,
        0,
        0.0,
        0,
        "排队中，等待下载槽位…",
        None,
    );
}

/// Download without emitting events. Used by tests and headless tooling.
pub async fn run_headless(
    state: Arc<AppState>,
    req: DownloadRequest,
    cancel: CancellationToken,
) -> Result<PathBuf, String> {
    let reporter = Reporter {
        app: None,
        id: req.id.clone(),
    };
    run_inner(&reporter, &state, &req, &cancel).await
}

pub async fn run(
    app: AppHandle,
    state: Arc<AppState>,
    req: DownloadRequest,
    cancel: CancellationToken,
) {
    let rep = Reporter::new(app, req.id.clone());

    match run_inner(&rep, &state, &req, &cancel).await {
        Ok(path) => {
            rep.emit(
                "done",
                "done",
                0,
                0,
                100.0,
                0,
                "下载完成",
                Some(path.to_string_lossy().to_string()),
            );
        }
        Err(err) if err == CANCELED || cancel.is_cancelled() => {
            rep.emit("canceled", "done", 0, 0, 0.0, 0, "已取消", None);
        }
        Err(err) => rep.emit("error", "error", 0, 0, 0.0, 0, &err, None),
    }
}

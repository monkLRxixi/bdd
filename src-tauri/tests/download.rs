use bilibili_down_lib::{AppState, bili, settings};

// Cargo's Windows integration test target gets the Tauri application manifest.
// Compile the downloader here to exercise its internal boundaries without
// exposing them as public API or building a WebView for the test.
#[allow(dead_code)]
mod download {
    include!("../src/download.rs");

    mod tests {
        include!("download/cases.rs");
    }
}

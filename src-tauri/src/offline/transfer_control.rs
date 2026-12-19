// ./src-tauri/src/offline/transfer_control.rs
//! Stop-downloads command. Cancelling is separate from cancelling an import.

use super::download::request_download_cancel;

/// Stop the downloads of the running sync: active transfers stop within about a
/// second and keep their `.part` files so they can resume, queued downloads are
/// dropped, and the assets report `cancelled`. An import that is already running
/// is not stopped (`cancel_offline_import` does that). The flag is cleared when
/// the next sync starts.
#[tauri::command]
pub async fn cancel_offline_downloads() -> Result<(), String> {
    request_download_cancel();
    Ok(())
}

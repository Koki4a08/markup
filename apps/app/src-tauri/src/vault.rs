//! The key that encrypts the saved account session.
//!
//! The session itself (access + refresh token) is stored by the frontend in the webview's storage,
//! AES-GCM encrypted (see `src/cloud/vault.ts`). Only this 32-byte key goes into the OS credential
//! store: Windows Credential Manager, the macOS Keychain or the Secret Service on Linux. The whole
//! session would not fit there anyway (Credential Manager caps a secret at 2560 bytes).
//!
//! Keychain calls can block (an unlock prompt on Linux), so they run off the main thread.

const SERVICE: &str = "org.markup.app";
const ACCOUNT: &str = "session-key";

/// base64url of 32 bytes, unpadded: the only shape the frontend writes.
fn is_key(value: &str) -> bool {
  value.len() == 43 && value.bytes().all(|b| b.is_ascii_alphanumeric() || b == b'-' || b == b'_')
}

fn entry() -> Result<keyring::Entry, String> {
  keyring::Entry::new(SERVICE, ACCOUNT).map_err(|e| format!("credential store unavailable: {e}"))
}

async fn off_main<T: Send + 'static>(f: impl FnOnce() -> Result<T, String> + Send + 'static) -> Result<T, String> {
  tauri::async_runtime::spawn_blocking(f).await.map_err(|e| e.to_string())?
}

/// The stored key, or None when there is none yet (or it is not one we wrote).
#[tauri::command]
pub async fn vault_key_get() -> Result<Option<String>, String> {
  off_main(|| match entry()?.get_password() {
    Ok(key) if is_key(&key) => Ok(Some(key)),
    Ok(_) => Ok(None),
    Err(keyring::Error::NoEntry) => Ok(None),
    Err(e) => Err(format!("could not read the session key: {e}")),
  })
  .await
}

#[tauri::command]
pub async fn vault_key_set(key: String) -> Result<(), String> {
  if !is_key(&key) {
    return Err("invalid key".into());
  }
  off_main(move || entry()?.set_password(&key).map_err(|e| format!("could not save the session key: {e}"))).await
}

#[tauri::command]
pub async fn vault_key_delete() -> Result<(), String> {
  off_main(|| match entry()?.delete_credential() {
    Ok(()) | Err(keyring::Error::NoEntry) => Ok(()),
    Err(e) => Err(format!("could not delete the session key: {e}")),
  })
  .await
}

// The encrypted session blobs themselves (`v1.<iv>.<data>`), one file per storage name.
//
// They used to live only in the webview's localStorage. WebView2 flushes localStorage to disk
// lazily, so a token refresh shortly before the app closed could be lost: the next launch then
// sent an already-rotated refresh token, Supabase treated it as reuse and revoked the session.
// A file written with fsync + rename is on disk before the command returns.

/// Storage names supabase-js uses: `markup.session`, `markup.session-code-verifier`, ...
fn is_blob_name(name: &str) -> bool {
  !name.is_empty() && name.len() <= 64 && name.bytes().all(|b| b.is_ascii_alphanumeric() || matches!(b, b'.' | b'-' | b'_'))
}

/// Only the ciphertext shape the frontend writes: `v1.` + base64url and dots, capped in size.
fn is_blob(value: &str) -> bool {
  value.starts_with("v1.") && value.len() <= 64 * 1024 && value.bytes().all(|b| b.is_ascii_alphanumeric() || matches!(b, b'.' | b'-' | b'_'))
}

fn blob_path<R: tauri::Runtime>(app: &tauri::AppHandle<R>, name: &str) -> Result<std::path::PathBuf, String> {
  use tauri::Manager;
  if !is_blob_name(name) {
    return Err("invalid name".into());
  }
  let dir = app.path().app_local_data_dir().map_err(|e| e.to_string())?.join("vault");
  Ok(dir.join(format!("{name}.txt")))
}

#[tauri::command]
pub async fn vault_blob_get<R: tauri::Runtime>(app: tauri::AppHandle<R>, name: String) -> Result<Option<String>, String> {
  let path = blob_path(&app, &name)?;
  off_main(move || match std::fs::read_to_string(&path) {
    Ok(value) if is_blob(value.trim()) => Ok(Some(value.trim().to_owned())),
    Ok(_) => Ok(None),
    Err(e) if e.kind() == std::io::ErrorKind::NotFound => Ok(None),
    Err(e) => Err(format!("could not read the session: {e}")),
  })
  .await
}

#[tauri::command]
pub async fn vault_blob_set<R: tauri::Runtime>(app: tauri::AppHandle<R>, name: String, value: String) -> Result<(), String> {
  if !is_blob(&value) {
    return Err("invalid value".into());
  }
  let path = blob_path(&app, &name)?;
  off_main(move || write_atomic(&path, value.as_bytes()).map_err(|e| format!("could not save the session: {e}"))).await
}

#[tauri::command]
pub async fn vault_blob_remove<R: tauri::Runtime>(app: tauri::AppHandle<R>, name: String) -> Result<(), String> {
  let path = blob_path(&app, &name)?;
  off_main(move || match std::fs::remove_file(&path) {
    Ok(()) => Ok(()),
    Err(e) if e.kind() == std::io::ErrorKind::NotFound => Ok(()),
    Err(e) => Err(format!("could not remove the session: {e}")),
  })
  .await
}

/// Write to a temp file, fsync it, then rename over the target: a crash leaves the old or the new
/// value, never half of one.
fn write_atomic(path: &std::path::Path, bytes: &[u8]) -> std::io::Result<()> {
  use std::io::Write;
  if let Some(dir) = path.parent() {
    std::fs::create_dir_all(dir)?;
  }
  let tmp = path.with_extension("tmp");
  {
    let mut file = std::fs::File::create(&tmp)?;
    file.write_all(bytes)?;
    file.sync_all()?;
  }
  std::fs::rename(&tmp, path)
}

#[cfg(test)]
mod tests {
  use super::{is_blob, is_blob_name, is_key, write_atomic};

  #[test]
  fn blob_names_and_values_are_narrow() {
    assert!(is_blob_name("markup.session"));
    assert!(is_blob_name("markup.session-code-verifier"));
    assert!(!is_blob_name("../evil"));
    assert!(!is_blob_name("a/b"));
    assert!(!is_blob_name(""));
    assert!(is_blob("v1.abc_-.DEF09"));
    assert!(!is_blob("{\"refresh_token\":\"x\"}"));
    assert!(!is_blob("v2.abc.def"));
  }

  #[test]
  fn atomic_write_replaces_the_file() {
    let dir = std::env::temp_dir().join(format!("markup-vault-test-{}", std::process::id()));
    let path = dir.join("markup.session.txt");
    write_atomic(&path, b"v1.one.two").unwrap();
    write_atomic(&path, b"v1.three.four").unwrap();
    assert_eq!(std::fs::read_to_string(&path).unwrap(), "v1.three.four");
    assert!(!path.with_extension("tmp").exists());
    let _ = std::fs::remove_dir_all(dir);
  }

  #[test]
  fn accepts_only_43_char_base64url() {
    assert!(is_key(&"a".repeat(43)));
    assert!(is_key("AZaz09-_AZaz09-_AZaz09-_AZaz09-_AZaz09-_abc"));
    assert!(!is_key(&"a".repeat(42)));
    assert!(!is_key(&"a".repeat(44)));
    assert!(!is_key(&format!("{}=", "a".repeat(42))));
    assert!(!is_key(&format!("{}/", "a".repeat(42))));
  }
}

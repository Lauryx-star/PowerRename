// Learn more about Tauri commands at https://tauri.app/develop/calling-rust/

use serde::Serialize;
use std::path::PathBuf;

#[derive(Serialize)]
struct FileEntry {
  name: String,
  path: String,
  kind: String, // "pdf" | "image" | "other"
  ext: String,  // "pdf" | "png" | ...
}

#[tauri::command]
fn rename_file(old_path: String, new_name: String) -> Result<String, String> {
    let old = PathBuf::from(&old_path);

    let parent = old.parent().ok_or("No parent directory")?;
    let new_path = parent.join(&new_name);

    // Simple safeguard - do not overwrite existing files
    if new_path.exists() {
        return Err("Target file already exists".into());
    }

    std::fs::rename(&old, &new_path).map_err(|e| e.to_string())?;
    Ok(new_path.to_string_lossy().to_string())
}

#[tauri::command]
fn read_file_bytes(path: String) -> Result<Vec<u8>, String> {
    std::fs::read(path).map_err(|e| e.to_string())
}

#[tauri::command]
fn list_files(dir: String) -> Result<Vec<FileEntry>, String> {
  use std::fs;

  let entries = fs::read_dir(&dir).map_err(|e| e.to_string())?;

  let mut files: Vec<FileEntry> = vec![];

  for e in entries.flatten() {
    let path: PathBuf = e.path();
    if !path.is_file() { continue; }

    let ext = path.extension().and_then(|s| s.to_str()).unwrap_or("").to_lowercase();
        let kind = match ext.as_str() {
          "pdf" => "pdf",
          "png" | "jpg" | "jpeg" | "webp" | "gif" => "image",
          _ => continue, // ignore other formats for now...
        }.to_string();

        let name = path.file_name().and_then(|n| n.to_str()).unwrap_or("").to_string();
        let path_str = path.to_string_lossy().to_string();

        files.push(FileEntry { name, path: path_str, kind, ext });
  }

  files.sort_by(|a, b| a.name.cmp(&b.name));
  Ok(files)
}


#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_opener::init())
        .plugin(tauri_plugin_dialog::init())
        .invoke_handler(tauri::generate_handler![
            list_files,
            read_file_bytes,
            rename_file
            ])
//         .invoke_handler(tauri::generate_handler![read_file_bytes])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}

//! Whole-library backups: copies of the SQLite database made with `VACUUM INTO`, which gives a
//! clean, consistent file even while the app is using the database.
//!
//! - Made by hand, every day automatically, and before an update changes the database.
//! - Kept in a folder the user picks (default: Documents\TubeMarks-backups); automatic ones are
//!   pruned to the newest `keep` of each kind.
//! - Restoring copies the chosen backup next to the database; the next launch swaps it in before
//!   the database is opened (see `prepare_database`).

use serde::{Deserialize, Serialize};
use sqlx::sqlite::SqliteConnectOptions;
use sqlx::{ConnectOptions, Row};
use std::path::{Path, PathBuf};
use std::time::{SystemTime, UNIX_EPOCH};

const IDENTIFIER: &str = "com.subbutvl.tubemarks";
const DB_FILE: &str = "tubemarks.db";
const RESTORE_FILE: &str = "tubemarks.db.restore";
const REPLACED_FILE: &str = "tubemarks.db.replaced";
const MARKER_FILE: &str = "restore-applied";
const SETTINGS_FILE: &str = "backup-settings.json";
const DEFAULT_KEEP: u32 = 30;

/// Kinds of backup, by file name prefix.
const AUTO: &str = "auto";
const BEFORE_UPDATE: &str = "before-update";
const BEFORE_RESTORE: &str = "before-restore";
const MANUAL: &str = "manual";

#[derive(Serialize, Deserialize, Clone)]
#[serde(rename_all = "camelCase")]
pub struct BackupSettings {
    /// The folder backups go to; None for the default.
    #[serde(default)]
    pub folder: Option<String>,
    #[serde(default = "default_keep")]
    pub keep: u32,
    #[serde(default = "default_true")]
    pub auto_daily: bool,
}

fn default_keep() -> u32 {
    DEFAULT_KEEP
}
fn default_true() -> bool {
    true
}

impl Default for BackupSettings {
    fn default() -> Self {
        BackupSettings { folder: None, keep: DEFAULT_KEEP, auto_daily: true }
    }
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct BackupFile {
    name: String,
    path: String,
    size: u64,
    modified_ms: u64,
    /// manual, auto, before-update or before-restore.
    kind: String,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct BackupInfo {
    folder: String,
    default_folder: String,
    keep: u32,
    auto_daily: bool,
    files: Vec<BackupFile>,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct BackupSummary {
    /// Rows per table, for tables the backup has.
    counts: Vec<(String, i64)>,
    /// Database format of the backup (its newest migration).
    schema: i64,
    modified_ms: u64,
}

// ---------- paths ----------

/// The app's data folder, where tubemarks.db lives: the same folder Tauri's SQL plugin uses.
fn data_dir() -> Option<PathBuf> {
    let base = if cfg!(windows) {
        std::env::var_os("APPDATA").map(PathBuf::from)
    } else if cfg!(target_os = "macos") {
        std::env::var_os("HOME").map(|h| PathBuf::from(h).join("Library").join("Application Support"))
    } else {
        std::env::var_os("XDG_CONFIG_HOME").map(PathBuf::from).or_else(|| std::env::var_os("HOME").map(|h| PathBuf::from(h).join(".config")))
    };
    base.map(|b| b.join(IDENTIFIER))
}

fn home_dir() -> Option<PathBuf> {
    std::env::var_os(if cfg!(windows) { "USERPROFILE" } else { "HOME" }).map(PathBuf::from)
}

/// Documents\TubeMarks-backups.
fn default_folder() -> PathBuf {
    home_dir().map(|h| h.join("Documents").join("TubeMarks-backups")).unwrap_or_else(|| PathBuf::from("TubeMarks-backups"))
}

fn need_data_dir() -> Result<PathBuf, String> {
    data_dir().ok_or_else(|| "Couldn’t find the app’s data folder.".to_string())
}

fn load_settings() -> BackupSettings {
    data_dir()
        .and_then(|d| std::fs::read_to_string(d.join(SETTINGS_FILE)).ok())
        .and_then(|t| serde_json::from_str(&t).ok())
        .unwrap_or_default()
}

fn save_settings(s: &BackupSettings) -> Result<(), String> {
    let dir = need_data_dir()?;
    std::fs::create_dir_all(&dir).map_err(|e| e.to_string())?;
    let text = serde_json::to_string_pretty(s).map_err(|e| e.to_string())?;
    std::fs::write(dir.join(SETTINGS_FILE), text).map_err(|e| format!("Couldn’t save the backup settings: {e}"))
}

fn folder_of(s: &BackupSettings) -> PathBuf {
    s.folder.as_ref().filter(|f| !f.trim().is_empty()).map(PathBuf::from).unwrap_or_else(default_folder)
}

// ---------- names and times ----------

fn now_ms() -> u64 {
    SystemTime::now().duration_since(UNIX_EPOCH).map(|d| d.as_millis() as u64).unwrap_or(0)
}

/// 2026-12-26_081500 (UTC), from milliseconds since 1970.
fn stamp(ms: u64) -> String {
    let secs = ms / 1000;
    let days = (secs / 86_400) as i64;
    let rem = secs % 86_400;
    // Civil date from days since 1970-01-01 (Howard Hinnant's algorithm).
    let z = days + 719_468;
    let era = z.div_euclid(146_097);
    let doe = z.rem_euclid(146_097);
    let yoe = (doe - doe / 1460 + doe / 36_524 - doe / 146_096) / 365;
    let doy = doe - (365 * yoe + yoe / 4 - yoe / 100);
    let mp = (5 * doy + 2) / 153;
    let d = doy - (153 * mp + 2) / 5 + 1;
    let m = if mp < 10 { mp + 3 } else { mp - 9 };
    let y = yoe + era * 400 + if m <= 2 { 1 } else { 0 };
    format!("{y:04}-{m:02}-{d:02}_{:02}{:02}{:02}", rem / 3600, (rem % 3600) / 60, rem % 60)
}

fn file_name(kind: &str, ms: u64) -> String {
    if kind == MANUAL {
        format!("tubemarks-{}.db", stamp(ms))
    } else {
        format!("tubemarks-{kind}-{}.db", stamp(ms))
    }
}

fn kind_of(name: &str) -> &'static str {
    for k in [AUTO, BEFORE_UPDATE, BEFORE_RESTORE] {
        if name.starts_with(&format!("tubemarks-{k}-")) {
            return k;
        }
    }
    MANUAL
}

fn list_files(folder: &Path) -> Vec<BackupFile> {
    let mut files: Vec<BackupFile> = std::fs::read_dir(folder)
        .into_iter()
        .flatten()
        .flatten()
        .filter_map(|e| {
            let name = e.file_name().to_string_lossy().to_string();
            if !name.starts_with("tubemarks") || !name.ends_with(".db") {
                return None;
            }
            let meta = e.metadata().ok().filter(|m| m.is_file())?;
            let modified_ms = meta.modified().ok().and_then(|t| t.duration_since(UNIX_EPOCH).ok()).map(|d| d.as_millis() as u64).unwrap_or(0);
            Some(BackupFile { kind: kind_of(&name).to_string(), path: e.path().to_string_lossy().to_string(), size: meta.len(), modified_ms, name })
        })
        .collect();
    files.sort_by(|a, b| b.modified_ms.cmp(&a.modified_ms).then_with(|| b.name.cmp(&a.name)));
    files
}

/// Keeps the newest `keep` automatic backups of each kind; backups made by hand are never removed.
fn prune(folder: &Path, keep: u32) {
    for k in [AUTO, BEFORE_UPDATE, BEFORE_RESTORE] {
        for f in list_files(folder).into_iter().filter(|f| f.kind == k).skip(keep.max(1) as usize) {
            let _ = std::fs::remove_file(&f.path);
        }
    }
}

// ---------- copying ----------

async fn open_read_only(path: &Path) -> Result<sqlx::SqliteConnection, String> {
    SqliteConnectOptions::new()
        .filename(path)
        .read_only(true)
        .connect()
        .await
        .map_err(|e| format!("Couldn’t open {}: {e}", path.display()))
}

/// A consistent copy of the database at `db` in `folder`. Written under a temporary name first,
/// so a half-written file never looks like a backup.
async fn vacuum_into(db: &Path, folder: &Path, kind: &str, keep: u32) -> Result<BackupFile, String> {
    if !db.exists() {
        return Err("There’s no library to back up yet.".into());
    }
    std::fs::create_dir_all(folder).map_err(|e| format!("Couldn’t make the folder {}: {e}", folder.display()))?;
    let ms = now_ms();
    let name = file_name(kind, ms);
    let target = folder.join(&name);
    let partial = folder.join(format!("{name}.partial"));
    let _ = std::fs::remove_file(&partial);
    let mut conn = open_read_only(db).await?;
    sqlx::query("VACUUM INTO ?")
        .bind(partial.to_string_lossy().to_string())
        .execute(&mut conn)
        .await
        .map_err(|e| format!("The backup failed: {e}"))?;
    drop(conn);
    std::fs::rename(&partial, &target).map_err(|e| format!("The backup failed: {e}"))?;
    prune(folder, keep);
    let size = std::fs::metadata(&target).map(|m| m.len()).unwrap_or(0);
    Ok(BackupFile { name, path: target.to_string_lossy().to_string(), size, modified_ms: ms, kind: kind.to_string() })
}

/// Checks that a file is a readable TubeMarks database no newer than this app, and counts what's in it.
async fn summarize(path: &Path, newest: i64) -> Result<BackupSummary, String> {
    let mut conn = open_read_only(path).await.map_err(|_| "That file isn’t a TubeMarks backup.".to_string())?;
    let check: String = sqlx::query("PRAGMA quick_check").fetch_one(&mut conn).await.and_then(|r| r.try_get(0)).map_err(|_| "That file isn’t a TubeMarks backup.".to_string())?;
    if check != "ok" {
        return Err(format!("That backup is damaged ({check})."));
    }
    let tables: Vec<String> = sqlx::query("SELECT name FROM sqlite_master WHERE type = 'table'")
        .fetch_all(&mut conn)
        .await
        .map_err(|e| e.to_string())?
        .iter()
        .filter_map(|r| r.try_get::<String, _>(0).ok())
        .collect();
    if !tables.iter().any(|t| t == "bookmarks") || !tables.iter().any(|t| t == "settings") {
        return Err("That file isn’t a TubeMarks backup.".into());
    }
    let schema: i64 = if tables.iter().any(|t| t == "_sqlx_migrations") {
        sqlx::query("SELECT COALESCE(MAX(version), 0) FROM _sqlx_migrations").fetch_one(&mut conn).await.and_then(|r| r.try_get(0)).unwrap_or(0)
    } else {
        0
    };
    if schema > newest {
        return Err("That backup was made by a newer version of TubeMarks. Update the app first.".into());
    }
    let mut counts = Vec::new();
    for t in ["bookmarks", "links", "rss_feeds", "rss_items", "media_items", "games", "read_items", "songs"] {
        if tables.iter().any(|x| x == t) {
            let n: i64 = sqlx::query(&format!("SELECT COUNT(*) FROM {t}")).fetch_one(&mut conn).await.and_then(|r| r.try_get(0)).unwrap_or(0);
            counts.push((t.to_string(), n));
        }
    }
    let modified_ms = std::fs::metadata(path).ok().and_then(|m| m.modified().ok()).and_then(|t| t.duration_since(UNIX_EPOCH).ok()).map(|d| d.as_millis() as u64).unwrap_or(0);
    Ok(BackupSummary { counts, schema, modified_ms })
}

// ---------- at launch ----------

/// Runs before the database is opened: swaps in a backup chosen for restore, then backs the
/// database up if this version of the app is about to change its format. Never stops the app
/// from starting; problems are only logged.
pub fn prepare_database(newest: i64) {
    let Some(dir) = data_dir() else { return };
    let db = dir.join(DB_FILE);
    let restore = dir.join(RESTORE_FILE);
    if restore.exists() {
        let _ = std::fs::remove_file(dir.join(REPLACED_FILE));
        if db.exists() {
            if let Err(e) = std::fs::rename(&db, dir.join(REPLACED_FILE)) {
                eprintln!("TubeMarks: couldn’t set the old library aside: {e}");
                return;
            }
        }
        for side in ["tubemarks.db-wal", "tubemarks.db-shm", "tubemarks.db-journal"] {
            let _ = std::fs::remove_file(dir.join(side));
        }
        match std::fs::rename(&restore, &db) {
            Ok(()) => {
                let _ = std::fs::write(dir.join(MARKER_FILE), now_ms().to_string());
            }
            Err(e) => {
                eprintln!("TubeMarks: couldn’t restore the backup: {e}");
                // Put the library back as it was.
                let _ = std::fs::rename(dir.join(REPLACED_FILE), &db);
            }
        }
    }
    if !db.exists() {
        return;
    }
    let settings = load_settings();
    tauri::async_runtime::block_on(async {
        let schema: i64 = match open_read_only(&db).await {
            Ok(mut conn) => sqlx::query("SELECT COALESCE(MAX(version), 0) FROM _sqlx_migrations").fetch_one(&mut conn).await.and_then(|r| r.try_get(0)).unwrap_or(newest),
            Err(_) => newest,
        };
        if schema < newest {
            if let Err(e) = vacuum_into(&db, &folder_of(&settings), BEFORE_UPDATE, settings.keep).await {
                eprintln!("TubeMarks: backup before the update failed: {e}");
            }
        }
    });
}

// ---------- commands ----------

#[tauri::command]
pub fn backup_info() -> BackupInfo {
    let s = load_settings();
    let folder = folder_of(&s);
    BackupInfo {
        files: list_files(&folder),
        folder: folder.to_string_lossy().to_string(),
        default_folder: default_folder().to_string_lossy().to_string(),
        keep: s.keep,
        auto_daily: s.auto_daily,
    }
}

#[tauri::command]
pub fn set_backup_settings(folder: Option<String>, keep: u32, auto_daily: bool) -> Result<BackupInfo, String> {
    let folder = folder.filter(|f| !f.trim().is_empty());
    if let Some(f) = &folder {
        let p = PathBuf::from(f);
        std::fs::create_dir_all(&p).map_err(|e| format!("Couldn’t use the folder {f}: {e}"))?;
        // Make sure backups can be written there.
        let probe = p.join(".tubemarks-write-test");
        std::fs::write(&probe, b"ok").map_err(|e| format!("Backups can’t be saved in {f}: {e}"))?;
        let _ = std::fs::remove_file(probe);
    }
    save_settings(&BackupSettings { folder, keep: keep.clamp(1, 1000), auto_daily })?;
    Ok(backup_info())
}

/// Backs the library up now. `kind` is "manual" or "auto".
#[tauri::command]
pub async fn make_backup(kind: String) -> Result<BackupFile, String> {
    let s = load_settings();
    let kind = if kind == AUTO { AUTO } else { MANUAL };
    vacuum_into(&need_data_dir()?.join(DB_FILE), &folder_of(&s), kind, s.keep).await
}

/// What a backup file holds, after checking it can be restored.
#[tauri::command]
pub async fn inspect_backup(path: String) -> Result<BackupSummary, String> {
    summarize(Path::new(&path), crate::newest_migration()).await
}

/// Sets a backup up to replace the library at the next launch, after backing up the library as it
/// is now. The app should restart right after.
#[tauri::command]
pub async fn stage_restore(path: String) -> Result<(), String> {
    let src = PathBuf::from(&path);
    summarize(&src, crate::newest_migration()).await?;
    let dir = need_data_dir()?;
    let s = load_settings();
    vacuum_into(&dir.join(DB_FILE), &folder_of(&s), BEFORE_RESTORE, s.keep).await.map_err(|e| format!("Couldn’t back up the library before restoring, so nothing was changed: {e}"))?;
    let restore = dir.join(RESTORE_FILE);
    let partial = dir.join(format!("{RESTORE_FILE}.partial"));
    let _ = std::fs::remove_file(&partial);
    // A clean copy of the backup, so a -wal file next to it can't be left behind.
    let mut conn = open_read_only(&src).await?;
    sqlx::query("VACUUM INTO ?").bind(partial.to_string_lossy().to_string()).execute(&mut conn).await.map_err(|e| format!("Couldn’t read the backup: {e}"))?;
    drop(conn);
    std::fs::rename(&partial, &restore).map_err(|e| e.to_string())
}

/// True once, right after a restore was swapped in at launch.
#[tauri::command]
pub fn take_restore_marker() -> bool {
    let Some(dir) = data_dir() else { return false };
    let marker = dir.join(MARKER_FILE);
    marker.exists() && std::fs::remove_file(marker).is_ok()
}

/// Opens the backups folder in Explorer or Finder.
#[tauri::command]
pub fn open_backup_folder(app: tauri::AppHandle) -> Result<(), String> {
    use tauri_plugin_opener::OpenerExt;
    let folder = folder_of(&load_settings());
    std::fs::create_dir_all(&folder).map_err(|e| e.to_string())?;
    app.opener().open_path(folder.to_string_lossy().to_string(), None::<&str>).map_err(|e| e.to_string())
}

#[tauri::command]
pub fn restart_app(app: tauri::AppHandle) {
    // Let go of the single-instance lock first, or the new copy would hand over to this one and quit.
    tauri_plugin_single_instance::destroy(&app);
    app.restart();
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn stamps_dates() {
        assert_eq!(stamp(0), "1970-01-01_000000");
        // 2026-12-26 08:15:30 UTC
        assert_eq!(stamp(1_798_272_930_000), "2026-12-26_081530");
        assert_eq!(stamp(951_782_400_000), "2000-02-29_000000");
    }

    #[test]
    fn names_kinds() {
        assert_eq!(kind_of(&file_name(AUTO, 0)), AUTO);
        assert_eq!(kind_of(&file_name(BEFORE_UPDATE, 0)), BEFORE_UPDATE);
        assert_eq!(kind_of(&file_name(MANUAL, 0)), MANUAL);
        assert_eq!(kind_of("tubemarks-2026-12-26-before-rss-health.db"), MANUAL);
    }

    #[test]
    fn backs_up_prunes_and_checks() {
        let dir = std::env::temp_dir().join(format!("tubemarks-test-{}", now_ms()));
        std::fs::create_dir_all(&dir).unwrap();
        let db = dir.join("live.db");
        tauri::async_runtime::block_on(async {
            let mut c = SqliteConnectOptions::new().filename(&db).create_if_missing(true).connect().await.unwrap();
            for q in ["CREATE TABLE settings (key TEXT PRIMARY KEY, value TEXT)", "CREATE TABLE bookmarks (id TEXT)", "INSERT INTO bookmarks VALUES ('a'), ('b')"] {
                sqlx::query(q).execute(&mut c).await.unwrap();
            }
            drop(c);
            let out = dir.join("out");
            for _ in 0..3 {
                vacuum_into(&db, &out, AUTO, 2).await.unwrap();
                std::thread::sleep(std::time::Duration::from_millis(1100));
            }
            let m = vacuum_into(&db, &out, MANUAL, 2).await.unwrap();
            let files = list_files(&out);
            assert_eq!(files.iter().filter(|f| f.kind == AUTO).count(), 2);
            assert_eq!(files.iter().filter(|f| f.kind == MANUAL).count(), 1);
            let s = summarize(Path::new(&m.path), 13).await.unwrap();
            assert_eq!(s.counts, vec![("bookmarks".to_string(), 2)]);
            std::fs::write(dir.join("junk.db"), b"not a database").unwrap();
            assert!(summarize(&dir.join("junk.db"), 13).await.is_err());
        });
        let _ = std::fs::remove_dir_all(dir);
    }

    /// Only on Linux, where the data folder comes from XDG_CONFIG_HOME and HOME.
    #[cfg(target_os = "linux")]
    #[test]
    fn restores_and_backs_up_at_launch() {
        let root = std::env::temp_dir().join(format!("tubemarks-launch-{}", now_ms()));
        std::env::set_var("XDG_CONFIG_HOME", root.join("config"));
        std::env::set_var("HOME", root.join("home"));
        let dir = data_dir().unwrap();
        std::fs::create_dir_all(&dir).unwrap();
        let make = |path: PathBuf, rows: i64, version: i64| {
            tauri::async_runtime::block_on(async move {
                let mut c = SqliteConnectOptions::new().filename(&path).create_if_missing(true).connect().await.unwrap();
                for q in ["CREATE TABLE settings (key TEXT PRIMARY KEY, value TEXT)", "CREATE TABLE bookmarks (id INTEGER)", "CREATE TABLE _sqlx_migrations (version INTEGER)"] {
                    sqlx::query(q).execute(&mut c).await.unwrap();
                }
                for i in 0..rows {
                    sqlx::query("INSERT INTO bookmarks VALUES (?)").bind(i).execute(&mut c).await.unwrap();
                }
                sqlx::query("INSERT INTO _sqlx_migrations VALUES (?)").bind(version).execute(&mut c).await.unwrap();
            })
        };
        make(dir.join(DB_FILE), 5, 13);
        make(dir.join(RESTORE_FILE), 2, 12);
        prepare_database(13);
        // The restore is in place, the old library set aside, and the app told so once.
        let n = tauri::async_runtime::block_on(async {
            let mut c = open_read_only(&dir.join(DB_FILE)).await.unwrap();
            sqlx::query("SELECT COUNT(*) FROM bookmarks").fetch_one(&mut c).await.unwrap().get::<i64, _>(0)
        });
        assert_eq!(n, 2);
        assert!(dir.join(REPLACED_FILE).exists() && !dir.join(RESTORE_FILE).exists());
        assert!(take_restore_marker());
        assert!(!take_restore_marker());
        // The restored backup is format 12, so it was backed up before this version updates it.
        let files = list_files(&default_folder());
        assert_eq!(files.iter().filter(|f| f.kind == BEFORE_UPDATE).count(), 1);
        // Up to date: no more backups at launch.
        prepare_database(12);
        assert_eq!(list_files(&default_folder()).len(), 1);
        let _ = std::fs::remove_dir_all(root);
    }
}

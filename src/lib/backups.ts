import type { Storage } from './storage';
import { isTauri } from './storage';

/** A backup file in the backups folder. */
export interface BackupFile {
  name: string;
  path: string;
  size: number;
  modifiedMs: number;
  kind: 'manual' | 'auto' | 'before-update' | 'before-restore';
}

export interface BackupInfo {
  folder: string;
  defaultFolder: string;
  keep: number;
  autoDaily: boolean;
  files: BackupFile[];
}

export interface BackupSummary {
  counts: [string, number][];
  schema: number;
  modifiedMs: number;
}

/** Settings key holding this device's preferences, so they travel inside the database backup. */
export const PREFS_SNAPSHOT_KEY = 'prefs-snapshot';
const PREF_PREFIX = 'tubemarks.';
const DAY = 24 * 60 * 60 * 1000;

let storage: Storage | null = null;
/** The library's storage, set once at startup so backups can save the preferences into it. */
export function setBackupStorage(s: Storage) {
  storage = s;
}

async function call<T>(cmd: string, args?: Record<string, unknown>): Promise<T> {
  if (!isTauri()) throw new Error('Backups work in the desktop app only.');
  const { invoke } = await import('@tauri-apps/api/core');
  return invoke<T>(cmd, args);
}

/** Every preference this device keeps outside the database (filters, layouts, fonts, boards…). */
export function prefsSnapshot(): Record<string, string> {
  const out: Record<string, string> = {};
  for (let i = 0; i < localStorage.length; i++) {
    const k = localStorage.key(i);
    if (k && k.startsWith(PREF_PREFIX)) out[k] = localStorage.getItem(k) ?? '';
  }
  return out;
}

/** Puts preferences from a restored backup back, over the ones here. */
export function applyPrefs(prefs: Record<string, string>) {
  for (const [k, v] of Object.entries(prefs)) if (k.startsWith(PREF_PREFIX) && typeof v === 'string') localStorage.setItem(k, v);
}

export const backupInfo = () => call<BackupInfo>('backup_info');
export const setBackupSettings = (folder: string | null, keep: number, autoDaily: boolean) => call<BackupInfo>('set_backup_settings', { folder, keep, autoDaily });
export const inspectBackup = (path: string) => call<BackupSummary>('inspect_backup', { path });
export const restartApp = () => call<void>('restart_app');
export const openBackupFolder = () => call<void>('open_backup_folder');

/** Backs up the whole library, with this device's preferences saved into it first. */
export async function backUpNow(kind: 'manual' | 'auto' = 'manual'): Promise<BackupFile> {
  await storage?.setSetting(PREFS_SNAPSHOT_KEY, JSON.stringify(prefsSnapshot()));
  return call<BackupFile>('make_backup', { kind });
}

/** Sets the backup up to replace the library when the app starts again (the library is backed up first). */
export const stageRestore = (path: string) => call<void>('stage_restore', { path });

/** The newest backup made automatically or by hand (not the ones made before an update or a restore). */
export function lastBackup(info: BackupInfo): BackupFile | undefined {
  return info.files.find((f) => f.kind === 'manual' || f.kind === 'auto');
}

/** Makes the daily backup if it's due. Returns it, or null when none was needed. */
export async function backUpIfDue(now = Date.now()): Promise<BackupFile | null> {
  const info = await backupInfo();
  if (!info.autoDaily) return null;
  const last = info.files.find((f) => f.kind === 'auto');
  if (last && now - last.modifiedMs < DAY) return null;
  return backUpNow('auto');
}

/** After a restore was swapped in at launch: brings back the preferences saved in it. Returns true if it did. */
export async function finishRestore(s: Storage): Promise<boolean> {
  if (!(await call<boolean>('take_restore_marker'))) return false;
  try {
    const raw = await s.getSetting(PREFS_SNAPSHOT_KEY);
    if (raw) applyPrefs(JSON.parse(raw));
  } catch {
    // Preferences are a nicety; the library itself is restored either way.
  }
  return true;
}

const TABLE_NAMES: Record<string, [string, string]> = {
  bookmarks: ['YouTube bookmark', 'YouTube bookmarks'],
  links: ['link', 'links'],
  rss_feeds: ['feed', 'feeds'],
  rss_items: ['article', 'articles'],
  media_items: ['movie or show', 'movies and shows'],
  games: ['game', 'games'],
  read_items: ['book, comic or magazine', 'books, comics and magazines'],
  songs: ['song', 'songs'],
};

/** "479 YouTube bookmarks, 2,104 links, …" */
export function describeCounts(counts: [string, number][]): string {
  return counts
    .filter(([t]) => TABLE_NAMES[t])
    .map(([t, n]) => `${n.toLocaleString()} ${TABLE_NAMES[t][n === 1 ? 0 : 1]}`)
    .join(', ');
}

export function sizeText(bytes: number): string {
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}

import { useEffect, useState } from 'react';
import {
  backUpNow, backupInfo, describeCounts, inspectBackup, lastBackup, openBackupFolder, restartApp, setBackupSettings, sizeText, stageRestore,
  type BackupInfo, type BackupSummary,
} from '../lib/backups';
import { isTauri } from '../lib/storage';
import { errorText } from '../state';
import { TrashPanel } from './TrashPanel';

function when(ms: number): string {
  const d = new Date(ms);
  const days = Math.floor((Date.now() - ms) / 86_400_000);
  const time = d.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' });
  if (days < 1 && d.getDate() === new Date().getDate()) return `today at ${time}`;
  return `${d.toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: days > 300 ? 'numeric' : undefined })} at ${time}`;
}

const KIND_TEXT = { manual: 'made by hand', auto: 'daily', 'before-update': 'before an update', 'before-restore': 'before a restore' } as const;

/** Backup and restore of the whole library, shown in Settings on every tab. */
export function BackupSection() {
  const [info, setInfo] = useState<BackupInfo | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [picked, setPicked] = useState<{ path: string; summary: BackupSummary } | null>(null);
  const [staged, setStaged] = useState(false);

  useEffect(() => {
    if (isTauri()) void backupInfo().then(setInfo).catch((e) => setError(errorText(e)));
  }, []);

  if (!isTauri()) {
    return (
      <div className="field">
        <span>Backup, restore and trash</span>
        <span className="hint">Backups of the whole library work in the desktop app.</span>
        <TrashPanel />
      </div>
    );
  }

  const run = async (work: () => Promise<void>) => {
    setBusy(true);
    setError(null);
    setNote(null);
    try {
      await work();
    } catch (e) {
      setError(errorText(e));
    } finally {
      setBusy(false);
    }
  };

  const backUp = () =>
    run(async () => {
      const f = await backUpNow('manual');
      setInfo(await backupInfo());
      setNote(`Backed up to ${f.name} (${sizeText(f.size)}).`);
    });

  const chooseFolder = () =>
    run(async () => {
      const { open } = await import('@tauri-apps/plugin-dialog');
      const dir = await open({ directory: true, multiple: false, defaultPath: info?.folder, title: 'Folder for TubeMarks backups' });
      if (typeof dir !== 'string' || !info) return;
      setInfo(await setBackupSettings(dir, info.keep, info.autoDaily));
      setNote('Backups will go to the new folder. Earlier ones stay where they were.');
    });

  const useDefault = () => run(async () => {
    if (info) setInfo(await setBackupSettings(null, info.keep, info.autoDaily));
  });

  const setAuto = (on: boolean) => run(async () => {
    if (info) setInfo(await setBackupSettings(info.folder === info.defaultFolder ? null : info.folder, info.keep, on));
  });

  const setKeep = (keep: number) => run(async () => {
    if (info) setInfo(await setBackupSettings(info.folder === info.defaultFolder ? null : info.folder, keep, info.autoDaily));
  });

  const pickRestore = () =>
    run(async () => {
      const { open } = await import('@tauri-apps/plugin-dialog');
      const path = await open({ multiple: false, directory: false, defaultPath: info?.folder, filters: [{ name: 'TubeMarks backup', extensions: ['db'] }], title: 'Restore TubeMarks from a backup' });
      if (typeof path !== 'string') return;
      setPicked({ path, summary: await inspectBackup(path) });
    });

  const restore = () =>
    run(async () => {
      if (!picked) return;
      await stageRestore(picked.path);
      setStaged(true);
      setPicked(null);
    });

  const last = info && lastBackup(info);
  const custom = info && info.folder !== info.defaultFolder;

  return (
    <div className="field backup-section">
      <span>Backup, restore and trash</span>
      <span className="hint">
        One file with everything: every tab, notes, highlights, filters and settings, including your YouTube key.
      </span>
      {info && (
        <div className="backup-status">
          {last ? <>Last backup {when(last.modifiedMs)} ({KIND_TEXT[last.kind]}, {sizeText(last.size)}).</> : <b>No backup yet.</b>}{' '}
          {info.files.length > 0 && <span className="hint">{info.files.length} backup{info.files.length === 1 ? '' : 's'} in the folder.</span>}
        </div>
      )}
      <div className="backup-row">
        <button type="button" className="btn btn-primary" disabled={busy || staged} onClick={() => void backUp()}>{busy ? 'Working…' : 'Back up now'}</button>
        <button type="button" className="btn" disabled={busy} onClick={() => void openBackupFolder().catch((e) => setError(errorText(e)))}>Open folder</button>
        <button type="button" className="btn" disabled={busy || staged} onClick={() => void pickRestore()}>Restore from a backup…</button>
      </div>
      {info && (
        <>
          <div className="backup-row">
            <span className="hint ellipsis" title={info.folder} style={{ minWidth: 0, flex: '1 1 260px' }}>Folder: {info.folder}</span>
            <button type="button" className="btn btn-sm" disabled={busy} onClick={() => void chooseFolder()}>Change folder</button>
            {custom && <button type="button" className="btn btn-sm" disabled={busy} onClick={() => void useDefault()}>Use Documents</button>}
          </div>
          <span className="hint">Pick a OneDrive, Google Drive or Dropbox folder to keep a copy off this PC too.</span>
          <label className="check-row">
            <input type="checkbox" checked={info.autoDaily} disabled={busy} onChange={(e) => void setAuto(e.target.checked)} />
            Back up automatically every day
            <span className="hint">
              Also before an update changes the library, and before a restore. Keeps the newest{' '}
              <select className="select select-sm" aria-label="Automatic backups to keep" value={info.keep} disabled={busy} onChange={(e) => void setKeep(Number(e.target.value))}>
                {[7, 14, 30, 60, 90].map((n) => <option key={n} value={n}>{n}</option>)}
              </select>{' '}
              of each; backups you make by hand are never removed.
            </span>
          </label>
        </>
      )}
      {picked && (
        <div className="backup-confirm" role="alertdialog" aria-label="Restore this backup?">
          <b>Replace your whole library with this backup?</b>
          <span>
            {picked.path.split(/[\\/]/).pop()}, from {when(picked.summary.modifiedMs)}: {describeCounts(picked.summary.counts) || 'an empty library'}.
          </span>
          <span className="hint">Everything you added or changed since then goes. Your library as it is now is backed up first, so you can go back. TubeMarks restarts to finish.</span>
          <div className="backup-row">
            <button type="button" className="btn btn-danger" disabled={busy} onClick={() => void restore()}>Restore and restart</button>
            <button type="button" className="btn" disabled={busy} onClick={() => setPicked(null)}>Cancel</button>
          </div>
        </div>
      )}
      {staged && (
        <div className="backup-confirm" role="status">
          <b>The backup is ready to restore.</b>
          <span>Your current library was backed up first. TubeMarks finishes the restore when it starts again.</span>
          <div className="backup-row">
            <button type="button" className="btn btn-primary" onClick={() => void restartApp().catch((e) => setError(`${errorText(e)}. Close TubeMarks and open it again.`))}>Restart now</button>
          </div>
        </div>
      )}
      {note && <div className="hint" role="status">{note}</div>}
      {error && <div className="error" role="alert">{error}</div>}
      <TrashPanel />
    </div>
  );
}

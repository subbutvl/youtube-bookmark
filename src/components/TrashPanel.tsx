import { useMemo, useState, useSyncExternalStore } from 'react';
import { getTrash, type TrashStore } from '../lib/trash';
import { TRASH_DAYS, type TrashEntry, type TrashKind } from '../lib/trash-types';
import { errorText, useToast } from '../state';

const KIND_LABEL: Record<TrashKind, string> = {
  bookmark: 'YouTube',
  link: 'Links',
  media: 'Movies & TV',
  game: 'Games',
  read: 'Books',
  song: 'Songs',
  feed: 'RSS feeds',
};

const EMPTY: TrashEntry[] = [];
const noop = () => () => {};

function useTrash(t: TrashStore | null): TrashEntry[] {
  return useSyncExternalStore(t?.subscribe ?? noop, t?.getSnapshot ?? (() => EMPTY));
}

function daysLeft(e: TrashEntry, now: number): number {
  return Math.max(0, TRASH_DAYS - Math.floor((now - Date.parse(e.deletedAt)) / 86_400_000));
}

/** Deleted entries from every tab, shown in Settings: put back or delete for good. */
export function TrashPanel() {
  const trash = getTrash();
  const list = useTrash(trash);
  const toast = useToast();
  const [open, setOpen] = useState(false);
  const [kind, setKind] = useState<TrashKind | 'all'>('all');
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const [confirmEmpty, setConfirmEmpty] = useState(false);
  const [busy, setBusy] = useState(false);
  const now = Date.now();

  const kinds = useMemo(() => [...new Set(list.map((e) => e.kind))], [list]);
  const shown = kind === 'all' ? list : list.filter((e) => e.kind === kind);
  const pickedHere = shown.filter((e) => picked.has(e.id));
  if (!trash) return null;

  const run = async (work: () => Promise<void>) => {
    setBusy(true);
    try {
      await work();
    } catch (e) {
      toast({ text: errorText(e) });
    } finally {
      setBusy(false);
    }
  };

  const restore = (es: TrashEntry[]) =>
    run(async () => {
      const r = await trash.restore(es.map((e) => e.id));
      setPicked(new Set());
      toast({ text: `Put back ${r.restored.toLocaleString()}${r.skipped ? `; ${r.skipped} ${r.skipped === 1 ? 'was' : 'were'} already saved again` : ''}.` });
    });

  const purge = (es: TrashEntry[]) =>
    run(async () => {
      await trash.purge(es.map((e) => e.id));
      setPicked(new Set());
    });

  const toggle = (id: string) =>
    setPicked((p) => {
      const n = new Set(p);
      if (n.has(id)) n.delete(id);
      else n.add(id);
      return n;
    });

  return (
    <div className="trash-panel">
      <div className="backup-row">
        <b>Trash</b>
        <span className="hint">
          {list.length ? `${list.length.toLocaleString()} deleted item${list.length === 1 ? '' : 's'}, kept for ${TRASH_DAYS} days.` : `Empty. Deleted items stay here for ${TRASH_DAYS} days.`}
        </span>
        {list.length > 0 && <button type="button" className="btn btn-sm" onClick={() => setOpen((o) => !o)} aria-expanded={open}>{open ? 'Hide' : 'Show'}</button>}
      </div>
      {open && list.length > 0 && (
        <>
          <div className="backup-row">
            <select className="select select-sm" aria-label="Show deleted items from" value={kind} onChange={(e) => setKind(e.target.value as TrashKind | 'all')}>
              <option value="all">Every tab ({list.length})</option>
              {kinds.map((k) => <option key={k} value={k}>{KIND_LABEL[k]} ({list.filter((e) => e.kind === k).length})</option>)}
            </select>
            <button type="button" className="btn btn-sm" disabled={busy} onClick={() => setPicked(new Set(pickedHere.length === shown.length ? [] : shown.map((e) => e.id)))}>
              {pickedHere.length === shown.length ? 'Select none' : 'Select all'}
            </button>
            {pickedHere.length > 0 && (
              <>
                <button type="button" className="btn btn-sm btn-primary" disabled={busy} onClick={() => void restore(pickedHere)}>Put back {pickedHere.length}</button>
                <button type="button" className="btn btn-sm" disabled={busy} onClick={() => void purge(pickedHere)}>Delete {pickedHere.length} for good</button>
              </>
            )}
            <button
              type="button"
              className={`btn btn-sm${confirmEmpty ? ' btn-danger' : ''}`}
              disabled={busy}
              onClick={() => (confirmEmpty ? void trash.empty().then(() => { setConfirmEmpty(false); setOpen(false); }) : setConfirmEmpty(true))}
              onBlur={() => setConfirmEmpty(false)}
            >
              {confirmEmpty ? 'Click again to empty' : 'Empty trash'}
            </button>
          </div>
          <div className="trash-list">
            {shown.map((e) => (
              <div className="trash-row" key={e.id}>
                <input type="checkbox" aria-label={`Select ${e.title}`} checked={picked.has(e.id)} onChange={() => toggle(e.id)} />
                <div className="trash-main">
                  <span className="ellipsis">{e.title}</span>
                  <span className="hint">{KIND_LABEL[e.kind]} · deleted {new Date(e.deletedAt).toLocaleDateString(undefined, { day: 'numeric', month: 'short' })} · {daysLeft(e, now)} days left</span>
                </div>
                <button type="button" className="btn btn-sm" disabled={busy} onClick={() => void restore([e])}>Put back</button>
              </div>
            ))}
          </div>
        </>
      )}
    </div>
  );
}

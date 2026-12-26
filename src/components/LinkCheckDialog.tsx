import { useMemo, useRef, useState } from 'react';
import { liveProblems, loadRecord, mergeCheck, saveRecord, STATE_LABEL, type CheckProblem, type CheckRecord, type CheckState, type Progress } from '../lib/link-check';
import { openExternal } from '../lib/platform';
import { errorText, useToast } from '../state';
import { Dialog } from './Dialog';
import { IconExternal, IconRefresh, IconTrash } from './Icons';

export interface CheckItem {
  id: string;
  title: string;
  url: string;
}

interface Props {
  /** Where this tab's results are remembered. */
  recordKey: string;
  title: string;
  /** "link" or "bookmark". */
  noun: string;
  items: CheckItem[];
  run: (items: CheckItem[], onProgress: Progress, signal: AbortSignal) => Promise<{ problems: CheckProblem[]; checked: number }>;
  /** Why the check can't run here, if it can't. */
  blocked?: string;
  /** What the check asks, shown under the buttons. */
  how: string;
  onDelete: (ids: string[]) => void;
  onShow: (id: string) => void;
  onClose: () => void;
}

const CHIP: Record<CheckState, string> = { dead: 'dead', removed: 'dead', private: 'quiet', unreachable: 'broken' };
const ORDER: CheckState[] = ['dead', 'removed', 'private', 'unreachable'];

const plural = (n: number, one: string) => `${n.toLocaleString()} ${one}${n === 1 ? '' : 's'}`;

function when(iso: string): string {
  const d = new Date(iso);
  const days = Math.floor((Date.now() - d.getTime()) / 86_400_000);
  const time = d.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' });
  if (days < 1 && d.getDate() === new Date().getDate()) return `today at ${time}`;
  if (days < 2) return `yesterday at ${time}`;
  return d.toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' });
}

/** Finds links that no longer work, and lets the person delete them, keep them, or check them again. */
export function LinkCheckDialog({ recordKey, title, noun, items, run, blocked, how, onDelete, onShow, onClose }: Props) {
  const toast = useToast();
  const [record, setRecordState] = useState<CheckRecord>(() => loadRecord(recordKey));
  const [progress, setProgress] = useState<{ done: number; total: number } | null>(null);
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const [confirm, setConfirm] = useState(false);
  const stop = useRef<AbortController | null>(null);

  const setRecord = (r: CheckRecord) => {
    setRecordState(r);
    saveRecord(recordKey, r);
  };

  const byId = useMemo(() => new Map(items.map((i) => [i.id, i])), [items]);
  const problems = liveProblems(record, (id) => byId.has(id)).sort((a, b) => ORDER.indexOf(a.state) - ORDER.indexOf(b.state));
  const keptCount = record.kept.filter((id) => byId.has(id)).length;
  const toCheck = items.filter((i) => !record.kept.includes(i.id));
  const pickedHere = problems.filter((p) => picked.has(p.id));
  const gone = problems.filter((p) => p.state !== 'unreachable');

  const check = async (list: CheckItem[], full: boolean) => {
    if (!list.length) return;
    const ctl = new AbortController();
    stop.current = ctl;
    setProgress({ done: 0, total: list.length });
    try {
      const res = await run(list, (done, total) => setProgress({ done, total }), ctl.signal);
      // A stopped check only replaces what it got to.
      const checkedIds = ctl.signal.aborted ? list.slice(0, res.checked).map((i) => i.id) : list.map((i) => i.id);
      const next = mergeCheck(loadRecord(recordKey), checkedIds, res.problems, full && !ctl.signal.aborted);
      setRecord(next);
      setPicked(new Set());
      const found = res.problems.length;
      toast({ text: ctl.signal.aborted ? `Stopped after ${plural(res.checked, noun)}. ${found ? `${plural(found, 'problem')} so far.` : ''}` : found ? `Found ${plural(found, 'problem')} in ${plural(list.length, noun)}.` : `All ${plural(list.length, noun)} work.` });
    } catch (e) {
      toast({ text: errorText(e) });
    } finally {
      setProgress(null);
      stop.current = null;
    }
  };

  const toggle = (id: string) => setPicked((p) => {
    const n = new Set(p);
    if (n.has(id)) n.delete(id);
    else n.add(id);
    return n;
  });

  const keep = (ids: string[]) => {
    setRecord({ ...record, kept: [...new Set([...record.kept, ...ids])] });
    setPicked(new Set());
    toast({ text: `Keeping ${plural(ids.length, noun)}. Later checks skip ${ids.length === 1 ? 'it' : 'them'}.` });
  };

  const remove = (ids: string[]) => {
    setConfirm(false);
    setPicked(new Set());
    onDelete(ids);
  };

  const close = () => {
    stop.current?.abort();
    onClose();
  };

  const busy = !!progress;
  const again = (ps: CheckProblem[]) => void check(ps.map((p) => byId.get(p.id)).filter((i): i is CheckItem => !!i), false);

  return (
    <Dialog title={title} variant="wide" onClose={close} footer={<button type="button" className="btn" onClick={close}>Done</button>}>
      <div className="dialog-body">
        <div className="health-bulk">
          <button type="button" className="btn btn-primary" disabled={busy || !!blocked || !toCheck.length} onClick={() => void check(toCheck, true)}>
            <IconRefresh size={14} />{record.checkedAt ? `Check all ${plural(toCheck.length, noun)} again` : `Check ${plural(toCheck.length, noun)}`}
          </button>
          {busy && <button type="button" className="btn" onClick={() => stop.current?.abort()}>Stop</button>}
          {!busy && problems.length > 0 && <button type="button" className="btn btn-sm" disabled={!!blocked} onClick={() => again(problems)}>Recheck the {plural(problems.length, 'problem')}</button>}
        </div>
        <div className="hint">
          {blocked ?? how}
          {record.checkedAt && ` Last checked ${when(record.checkedAt)}: ${plural(record.checked, noun)}.`}
        </div>
        {progress && (
          <div className="banner" role="status">
            <span className="grow">Checking… {progress.done.toLocaleString()} of {progress.total.toLocaleString()}</span>
            <div className="progress"><div style={{ width: `${(progress.done / Math.max(1, progress.total)) * 100}%` }} /></div>
          </div>
        )}

        {problems.length > 0 && (
          <div className="health-bulk">
            <button type="button" className="btn btn-sm" onClick={() => setPicked(new Set(gone.map((p) => p.id)))} disabled={!gone.length}>Select the {plural(gone.length, 'gone one')}</button>
            {pickedHere.length > 0 && (
              <>
                <button
                  type="button"
                  className={`btn btn-sm${confirm ? ' btn-danger' : ''}`}
                  onClick={() => (confirm ? remove(pickedHere.map((p) => p.id)) : setConfirm(true))}
                  onBlur={() => setConfirm(false)}
                >
                  <IconTrash size={13} />{confirm ? `Click again to delete ${pickedHere.length}` : `Delete ${pickedHere.length} selected`}
                </button>
                <button type="button" className="btn btn-sm" onClick={() => keep(pickedHere.map((p) => p.id))}>Keep {pickedHere.length} selected</button>
                <button type="button" className="btn btn-sm" disabled={busy || !!blocked} onClick={() => again(pickedHere)}>Recheck selected</button>
              </>
            )}
          </div>
        )}

        {!problems.length ? (
          <div className="empty" style={{ padding: 24 }}>
            <h2>{record.checkedAt ? `Every ${noun} works` : `Not checked yet`}</h2>
            {!record.checkedAt && <span>Checking takes a few minutes for a few thousand {noun}s. You can keep using the app.</span>}
          </div>
        ) : (
          <div className="health-list">
            {problems.map((p) => {
              const it = byId.get(p.id)!;
              const moved = p.finalUrl && p.finalUrl !== it.url ? p.finalUrl : null;
              return (
                <div className="health-row" key={p.id}>
                  <input type="checkbox" aria-label={`Select ${it.title}`} checked={picked.has(p.id)} onChange={() => toggle(p.id)} />
                  <div className="health-main">
                    <div className="health-title">
                      <span className="ellipsis">{it.title || it.url}</span>
                      <span className={`status-chip ${CHIP[p.state]}`}>{STATE_LABEL[p.state]}</span>
                    </div>
                    <div className="health-meta ellipsis" title={it.url}>{p.reason} · {it.url}</div>
                    {moved && <div className="health-meta ellipsis" title={moved}>Now leads to {moved}</div>}
                  </div>
                  <div className="health-actions">
                    <button type="button" className="btn btn-sm" onClick={() => { stop.current?.abort(); onShow(p.id); }}>Show</button>
                    <button type="button" className="btn btn-sm" onClick={() => keep([p.id])}>Keep</button>
                    <button type="button" className="btn btn-sm" onClick={() => remove([p.id])}><IconTrash size={13} />Delete</button>
                    <button type="button" className="icon-btn sm" aria-label="Open in browser" title="Open in browser" onClick={() => void openExternal(it.url)}><IconExternal size={14} /></button>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {keptCount > 0 && (
          <div className="hint">
            {plural(keptCount, noun)} you chose to keep {keptCount === 1 ? 'is' : 'are'} skipped.{' '}
            <button type="button" className="btn-link" onClick={() => setRecord({ ...record, kept: record.kept.filter((id) => !byId.has(id)) })}>Check them again next time</button>
          </div>
        )}
      </div>
    </Dialog>
  );
}

/** The Settings row that opens the check. */
export function LinkCheckField({ recordKey, noun, label, exists, onOpen }: { recordKey: string; noun: string; label: string; exists: (id: string) => boolean; onOpen: () => void }) {
  const r = loadRecord(recordKey);
  const n = liveProblems(r, exists).length;
  return (
    <div className="field">
      <span>{label}</span>
      <span className="hint">
        Finds {noun}s that are gone, so you can delete or keep them.
        {r.checkedAt ? ` Last checked ${when(r.checkedAt)}${n ? `: ${plural(n, 'problem')} found.` : ', all working.'}` : ''}
      </span>
      <div className="row" style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
        <button type="button" className="btn" onClick={onOpen}>Check for dead {noun}s</button>
      </div>
    </div>
  );
}

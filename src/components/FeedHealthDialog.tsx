import { useMemo, useState } from 'react';
import { openExternal } from '../lib/platform';
import { DEAD_DAYS, feedHealth, needsLook, QUIET_DAYS, type FeedHealth, type FeedStatus } from '../lib/rss-health';
import type { RssStore } from '../lib/rss-store';
import type { RssLibrary } from '../lib/rss-types';
import { isTauri } from '../lib/storage';
import { errorText, useToast } from '../state';
import { Dialog } from './Dialog';
import { IconExternal, IconRefresh, IconTrash } from './Icons';

type Show = 'look' | 'all' | 'unfollowed';

const STATUS_TEXT: Record<FeedStatus, string> = {
  broken: 'Failing',
  dead: 'Failing for weeks',
  quiet: 'Quiet',
  new: 'Not read yet',
  ok: 'Working',
  unfollowed: 'Unfollowed',
};

function since(iso: string | null | undefined, now: number): string {
  if (!iso) return 'never';
  const days = Math.floor((now - Date.parse(iso)) / 86_400_000);
  if (days < 1) return 'today';
  if (days === 1) return 'yesterday';
  if (days < 60) return `${days} days ago`;
  const months = Math.round(days / 30);
  if (months < 24) return `${months} months ago`;
  return `${Math.round(days / 365)} years ago`;
}

const plural = (n: number, one: string, many = `${one}s`) => `${n.toLocaleString()} ${n === 1 ? one : many}`;

/** Which feeds are failing, have gone quiet, or were unfollowed with saved articles kept; with retry and clean-up. */
export function FeedHealthDialog({ lib, store, onClose, onShowFeed }: { lib: RssLibrary; store: RssStore; onClose: () => void; onShowFeed: (id: string) => void }) {
  const toast = useToast();
  const now = Date.now();
  const all = useMemo(() => feedHealth(lib, now).sort((a, b) => a.feed.title.localeCompare(b.feed.title, undefined, { sensitivity: 'base' })), [lib]); // eslint-disable-line react-hooks/exhaustive-deps
  const look = all.filter(needsLook);
  const unfollowed = all.filter((h) => h.status === 'unfollowed');
  const followed = all.filter((h) => h.status !== 'unfollowed');
  const [show, setShow] = useState<Show>(look.length ? 'look' : 'all');
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const [confirm, setConfirm] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const rows = show === 'look' ? look : show === 'unfollowed' ? unfollowed : followed;
  // Failing first, then quiet, then the rest.
  const order: FeedStatus[] = ['dead', 'broken', 'quiet', 'new', 'ok', 'unfollowed'];
  const sorted = [...rows].sort((a, b) => order.indexOf(a.status) - order.indexOf(b.status));
  const pickedHere = sorted.filter((h) => picked.has(h.feed.id));
  const failing = followed.filter((h) => h.status === 'broken' || h.status === 'dead');

  const toggle = (id: string) => setPicked((p) => {
    const n = new Set(p);
    if (n.has(id)) n.delete(id);
    else n.add(id);
    return n;
  });

  const run = async (work: () => Promise<void>) => {
    setBusy(true);
    try {
      await work();
    } catch (e) {
      toast({ text: errorText(e) });
    } finally {
      setBusy(false);
      setConfirm(null);
    }
  };

  const unfollow = (hs: FeedHealth[]) =>
    run(async () => {
      const kept = await store.unfollow(hs.map((h) => h.feed.id));
      setPicked(new Set());
      const what = hs.length === 1 ? hs[0].feed.title : plural(hs.length, 'feed');
      toast({ text: `Stopped following ${what}.${kept ? ` ${plural(kept, 'saved article')} kept; they’re under Unfollowed here.` : ''}` }, 8000);
    });

  const retry = (hs: FeedHealth[]) =>
    run(async () => {
      await Promise.all(hs.map((h) => store.refresh(h.feed.id)));
      const still = hs.filter((h) => store.getSnapshot().feeds.find((f) => f.id === h.feed.id)?.lastError).length;
      toast({ text: still ? `${plural(hs.length - still, 'feed')} working again, ${still} still failing.` : hs.length === 1 ? `${hs[0].feed.title} is working again.` : 'All of them are working again.' });
    });

  const refollow = (h: FeedHealth) =>
    run(async () => {
      await store.refollow(h.feed.id);
      toast({ text: `Following ${h.feed.title} again.` });
    });

  const remove = (h: FeedHealth) =>
    run(async () => {
      await store.deleteFeeds([h.feed.id]);
      toast({ text: `Deleted ${h.feed.title} and its ${plural(h.saved, 'saved article')}.` });
    });

  const twoClick = (key: string, label: string, sure: string, act: () => void, danger = true) => (
    <button
      type="button"
      className={`btn btn-sm${confirm === key && danger ? ' btn-danger' : ''}`}
      disabled={busy}
      onClick={() => (confirm === key ? act() : setConfirm(key))}
      onBlur={() => setConfirm((c) => (c === key ? null : c))}
    >
      <IconTrash size={13} />{confirm === key ? sure : label}
    </button>
  );

  return (
    <Dialog title="Feed health" variant="wide" onClose={onClose} footer={<button type="button" className="btn" onClick={onClose}>Done</button>}>
      <div className="dialog-body">
        <div className="health-bulk">
          <div className="seg" role="group" aria-label="Show">
            <button type="button" aria-pressed={show === 'look'} onClick={() => setShow('look')}>Needs a look ({look.length})</button>
            <button type="button" aria-pressed={show === 'all'} onClick={() => setShow('all')}>All feeds ({followed.length})</button>
            <button type="button" aria-pressed={show === 'unfollowed'} onClick={() => setShow('unfollowed')}>Unfollowed ({unfollowed.length})</button>
          </div>
          {show !== 'unfollowed' && failing.length > 0 && (
            <button type="button" className="btn btn-sm" disabled={busy || !isTauri()} onClick={() => void retry(failing)}><IconRefresh size={13} />Retry {failing.length} failing</button>
          )}
          {show !== 'unfollowed' && pickedHere.length > 0 && twoClick('bulk', `Unfollow ${pickedHere.length} selected`, `Click again to unfollow ${pickedHere.length}`, () => void unfollow(pickedHere))}
        </div>
        <div className="hint">
          {show === 'unfollowed'
            ? 'Feeds you stopped following that still have starred, saved or annotated articles. They aren’t read any more; their saved articles stay in Starred, Read later, Notes and your boards.'
            : `Failing: the last refresh didn’t work (for weeks: ${DEAD_DAYS} days or more). Quiet: no new article in ${QUIET_DAYS} days. Unfollowing keeps any starred, saved or annotated articles.`}
        </div>
        {!sorted.length ? (
          <div className="empty" style={{ padding: 24 }}>
            <h2>{show === 'look' ? 'Every feed is working' : show === 'unfollowed' ? 'No unfollowed feeds' : 'No feeds yet'}</h2>
          </div>
        ) : (
          <div className="health-list">
            {sorted.map((h) => {
              const f = h.feed;
              const isOff = h.status === 'unfollowed';
              return (
                <div className="health-row" key={f.id}>
                  {isOff ? <span /> : <input type="checkbox" aria-label={`Select ${f.title}`} checked={picked.has(f.id)} onChange={() => toggle(f.id)} />}
                  <div className="health-main">
                    <div className="health-title">
                      <span className="ellipsis">{f.title}</span>
                      <span className={`status-chip ${h.status}`}>{STATUS_TEXT[h.status]}</span>
                    </div>
                    <div className="health-meta">
                      {[
                        f.folder || 'Uncategorized',
                        h.newestAt ? `newest article ${since(h.newestAt, now)}` : 'no articles yet',
                        !isOff && `${plural(h.lastMonth, 'article')} in the last 30 days`,
                        h.saved > 0 && plural(h.saved, 'saved article'),
                        isOff ? `unfollowed ${since(f.unfollowedAt, now)}` : `checked ${since(f.lastFetchedAt, now)}`,
                      ].filter(Boolean).join(' · ')}
                    </div>
                    {f.lastError && !isOff && (
                      <div className="health-err" title={f.lastError}>
                        {f.failingSince ? `Failing since ${since(f.failingSince, now)}: ` : 'Last refresh failed: '}{f.lastError}
                      </div>
                    )}
                  </div>
                  <div className="health-actions">
                    {isOff ? (
                      <>
                        <button type="button" className="btn btn-sm" disabled={busy || !isTauri()} onClick={() => void refollow(h)}>Follow again</button>
                        {twoClick(`del:${f.id}`, 'Delete', `Delete ${plural(h.saved, 'saved article')} too?`, () => void remove(h))}
                      </>
                    ) : (
                      <>
                        {(h.status === 'broken' || h.status === 'dead') && <button type="button" className="btn btn-sm" disabled={busy || !isTauri()} onClick={() => void retry([h])}><IconRefresh size={13} />Retry</button>}
                        <button type="button" className="btn btn-sm" onClick={() => { onShowFeed(f.id); onClose(); }}>Show</button>
                        {twoClick(`un:${f.id}`, 'Unfollow', 'Click again', () => void unfollow([h]))}
                      </>
                    )}
                    {(f.siteUrl || f.url) && (
                      <button type="button" className="icon-btn sm" aria-label="Open the site" title="Open the site" onClick={() => void openExternal(f.siteUrl || f.url)}><IconExternal size={14} /></button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </Dialog>
  );
}

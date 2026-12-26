import { useDeferredValue, useEffect, useMemo, useRef, useState } from 'react';
import { openExternal } from '../lib/platform';
import { onFocusRequest, requestFocus, searchAll, takeFocus, type FocusRequest, type Hit, type HitGroup } from '../lib/search-all';
import { useGames, useLibrary, useLinks, useMedia, useReading, useRss, useSongs, type Mode } from '../state';
import { Dialog } from './Dialog';
import { IconExternal, IconSearch } from './Icons';

/** Opens the search across every tab (Ctrl+K, or the search button in the header). */
export const SEARCH_ALL_EVENT = 'tubemarks:search-all';
export const openSearchAll = () => window.dispatchEvent(new Event(SEARCH_ALL_EVENT));

/** Runs `handle` when the search across tabs asks this tab to show something, now or later. */
export function useFocusRequest(modes: Mode | Mode[], handle: (r: FocusRequest) => void) {
  const latest = useRef(handle);
  latest.current = handle;
  const key = Array.isArray(modes) ? modes.join(',') : modes;
  useEffect(() => {
    const list = key.split(',') as Mode[];
    const check = () => {
      const r = takeFocus(list);
      if (r) latest.current(r);
    };
    check();
    const off = onFocusRequest(check);
    return () => {
      off();
    };
  }, [key]);
}

/** Search every tab at once; picking a result goes to its tab and shows it. */
export function SearchAllDialog({ onClose, setMode }: { onClose: () => void; setMode: (m: Mode) => void }) {
  const lib = useLibrary();
  const links = useLinks();
  const rss = useRss();
  const media = useMedia();
  const games = useGames();
  const reading = useReading();
  const songs = useSongs();
  const [query, setQuery] = useState('');
  const q = useDeferredValue(query);
  const [at, setAt] = useState(0);
  const listRef = useRef<HTMLDivElement>(null);

  const { groups } = useMemo(
    () => searchAll({ bookmarks: lib.bookmarks, links: links.links, feeds: rss.feeds, articles: rss.items, media: media.items, games: games.games, reads: reading.items, songs: songs.songs }, q),
    [lib.bookmarks, links.links, rss, media.items, games.games, reading.items, songs.songs, q],
  );
  const flat = groups.flatMap((g) => g.hits);
  useEffect(() => setAt(0), [q]);
  useEffect(() => {
    listRef.current?.querySelector('[data-active="true"]')?.scrollIntoView({ block: 'nearest' });
  }, [at]);

  const go = (h: Hit, external = false) => {
    if (external && h.url) {
      void openExternal(h.url);
      return;
    }
    onClose();
    setMode(h.mode);
    requestFocus({ mode: h.mode, id: h.id, query: h.title.replace(/ \(\d{4}\)$/, '') });
  };
  const goTab = (g: HitGroup) => {
    onClose();
    setMode(g.mode);
    requestFocus({ mode: g.mode, kind: g.kind, query });
  };

  return (
    <Dialog title="Search everything" variant="wide" onClose={onClose}>
      <div className="dialog-body search-all">
        <div className="search">
          <IconSearch />
          <label htmlFor="search-all" className="sr-only">Search every tab</label>
          <input
            id="search-all"
            className="input"
            type="search"
            autoFocus
            placeholder="Search every tab: videos, links, articles, movies, games, books, songs"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'ArrowDown') setAt((a) => Math.min(flat.length - 1, a + 1));
              else if (e.key === 'ArrowUp') setAt((a) => Math.max(0, a - 1));
              else if (e.key === 'Enter' && flat[at]) go(flat[at], e.shiftKey);
              else return;
              e.preventDefault();
            }}
          />
        </div>
        <div className="search-all-results" ref={listRef}>
          {!q.trim() ? (
            <div className="hint">Type to search. ↑ ↓ to move, Enter to show it in its tab, Shift+Enter to open it in the browser.</div>
          ) : !groups.length ? (
            <div className="hint">Nothing matches “{q.trim()}” in any tab.</div>
          ) : (
            groups.map((g) => (
              <section key={`${g.mode}:${g.kind ?? ''}`} className="search-group">
                <div className="search-group-head">
                  <b>{g.label}</b>
                  <button type="button" className="btn-link hint" onClick={() => goTab(g)}>
                    {g.total > g.hits.length ? `See all ${g.total.toLocaleString()} in ${g.label}` : `Search in ${g.label}`}
                  </button>
                </div>
                {g.hits.map((h) => {
                  const active = flat[at] === h;
                  return (
                    <div key={`${h.mode}:${h.id}`} className="search-hit" data-active={active}>
                      <button type="button" className="search-hit-main" onClick={() => go(h)} onMouseEnter={() => setAt(flat.indexOf(h))}>
                        <span className="ellipsis">{h.title}</span>
                        {h.detail && <span className="hint ellipsis">{h.detail}</span>}
                      </button>
                      {h.url && (
                        <button type="button" className="icon-btn sm" aria-label="Open in browser" title="Open in browser (Shift+Enter)" onClick={() => go(h, true)}><IconExternal size={14} /></button>
                      )}
                    </div>
                  );
                })}
              </section>
            ))
          )}
        </div>
      </div>
    </Dialog>
  );
}

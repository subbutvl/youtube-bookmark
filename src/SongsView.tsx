import { useDeferredValue, useEffect, useMemo, useState } from 'react';
import { Header } from './components/Header';
import { useFocusRequest } from './components/SearchAll';
import { IconClock, IconRefresh, IconSearch, IconStar } from './components/Icons';
import { Poster } from './components/MediaDialogs';
import { SettingsDialog } from './components/SettingsDialog';
import { ShortcutsDialog } from './components/ShortcutsDialog';
import { ShowMore } from './components/ShowMore';
import { SongAddDialog, SongDetail, SongEditDialog } from './components/SongDialogs';
import { pickTextFile, saveTextFile } from './lib/platform';
import {
  artistsOf, blankSong, decadeOf, LANGUAGES, languageLabel, LISTEN_LABELS, SONG_GENRES, songCover,
  type ListenStatus, type Song, type SongGenre,
} from './lib/song-types';
import { topSongs } from './lib/song-store';
import { isTauri } from './lib/storage';
import { fold } from './lib/view';
import { errorText, usePref, useSongs, useSongStore, useToast, type Density, type Shell } from './state';

type Modal =
  | { kind: 'add'; text: string }
  | { kind: 'open'; id: string }
  | { kind: 'edit'; song: Song; isNew: boolean }
  | { kind: 'settings' }
  | { kind: 'help' }
  | null;

type SortKey = 'rank' | 'added' | 'title' | 'artist' | 'year-desc' | 'year-asc' | 'mine';
const SORTS: Record<SortKey, string> = {
  rank: 'Starter list order', added: 'Recently added', title: 'Name', artist: 'Artist', 'year-desc': 'Newest', 'year-asc': 'Oldest', mine: 'My rating',
};
type StatusFilter = ListenStatus | 'all';
const STATUS_FILTERS: StatusFilter[] = ['all', 'loved', 'later'];
const PAGE = 120;
const topCount = topSongs().length;
/** Artists listed in the sidebar (the ones with the most songs). */
const ARTISTS_SHOWN = 30;

interface Filters {
  language: string;
  decade: string;
  genre: SongGenre | '';
  artist: string;
  composer: string;
}
const NO_FILTERS: Filters = { language: '', decade: '', genre: '', artist: '', composer: '' };

/** The Songs tab: a starter list of English, Tamil and Hindi songs plus songs added by name or link, with filters by language, decade, genre and artist. */
export function SongsView({ shell }: { shell: Shell }) {
  const store = useSongStore();
  const lib = useSongs();
  const toast = useToast();
  const { theme, setThemePref } = shell;
  const [density, setDensity] = usePref<Density>('density', 'comfortable');
  const [sort, setSort] = usePref<SortKey>('songSort', 'rank');
  const [modal, setModal] = useState<Modal>(null);
  const [query, setQuery] = useState('');
  const [status, setStatus] = useState<StatusFilter>('all');
  const [f, setF] = useState<Filters>(NO_FILTERS);
  const [limit, setLimit] = useState(PAGE);
  // The search across every tab asks to show an entry, or to search for something.
  useFocusRequest('songs', (r) => {
    setStatus('all');
    setF(NO_FILTERS);
    setQuery(r.id ? '' : r.query);
    if (r.id) setModal({ kind: 'open', id: r.id });
  });
  const shownQuery = useDeferredValue(query);
  const shownF = useDeferredValue(f);
  const songs = lib.songs;

  const facets = useMemo(() => {
    const count = (pick: (s: Song) => string[]) => {
      const n = new Map<string, number>();
      for (const s of songs) for (const k of new Set(pick(s))) n.set(k, (n.get(k) ?? 0) + 1);
      return n;
    };
    const artists = count((s) => artistsOf(s.artist, s.language));
    const top = new Map([...artists].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).slice(0, ARTISTS_SHOWN).filter(([, n]) => n > 1));
    const composers = count((s) => artistsOf(s.composer, s.language));
    const topComposers = new Map([...composers].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).slice(0, ARTISTS_SHOWN).filter(([, n]) => n > 1));
    return {
      composers: topComposers,
      languages: count((s) => (s.language ? [s.language] : [])),
      decades: count((s) => (s.year ? [decadeOf(s.year)] : [])),
      genres: count((s) => s.genres),
      artists: top,
      status: count((s) => [s.status]),
    };
  }, [songs]);

  const items = useMemo(() => {
    const q = fold(shownQuery.trim());
    const list = songs.filter((s) => {
      if (status !== 'all' && s.status !== status) return false;
      if (shownF.language && s.language !== shownF.language) return false;
      if (shownF.decade && decadeOf(s.year) !== shownF.decade) return false;
      if (shownF.genre && !s.genres.includes(shownF.genre)) return false;
      if (shownF.artist && !artistsOf(s.artist, s.language).includes(shownF.artist)) return false;
      if (shownF.composer && !artistsOf(s.composer, s.language).includes(shownF.composer)) return false;
      if (q && !fold([s.title, s.artist, s.album, s.year ?? '', s.composer, s.lyricist, languageLabel(s.language), s.genres.map((x) => SONG_GENRES[x]).join(' '), s.notes].join(' ')).includes(q)) return false;
      return true;
    });
    const cmp: Record<SortKey, (a: Song, b: Song) => number> = {
      rank: (a, b) => (a.rank ?? 1e6) - (b.rank ?? 1e6) || b.createdAt.localeCompare(a.createdAt),
      added: (a, b) => b.createdAt.localeCompare(a.createdAt),
      title: (a, b) => a.title.localeCompare(b.title),
      artist: (a, b) => a.artist.localeCompare(b.artist),
      'year-desc': (a, b) => (b.year ?? -1) - (a.year ?? -1),
      'year-asc': (a, b) => (a.year ?? 9999) - (b.year ?? 9999),
      mine: (a, b) => (b.myRating ?? -1) - (a.myRating ?? -1),
    };
    return list.sort((a, b) => cmp[sort](a, b) || a.title.localeCompare(b.title));
  }, [songs, shownQuery, status, shownF, sort]);
  useEffect(() => setLimit(PAGE), [shownQuery, status, shownF, sort]);

  const pending = songs.filter((s) => s.metadataStatus === 'pending' && !store.fetching.has(s.id));
  const failed = songs.filter((s) => s.metadataStatus === 'failed');
  const anyFilter = Object.values(f).some(Boolean);

  const quickAdd = async (text: string) => {
    setModal(store.canFetch ? { kind: 'add', text } : { kind: 'edit', song: blankSong({ title: text }), isNew: true });
    return true;
  };

  const added = (song: Song, existed: boolean) => {
    if (existed) toast({ text: `${song.title} is already saved.` });
    setModal({ kind: 'open', id: song.id });
  };

  const addTop = async () => {
    try {
      const r = await store.addTop();
      toast({ text: r.added ? `Added ${r.added} songs${r.skipped ? ` (${r.skipped} were already saved)` : ''}. Their videos and links are being looked up.` : 'They’re all saved already.' }, 8000);
      setSort('rank');
    } catch (e) {
      toast({ text: errorText(e) });
    }
  };

  const exportAll = async () => {
    try {
      if (await saveTextFile(`songs-${new Date().toISOString().slice(0, 10)}.json`, store.exportJson(), 'json')) toast({ text: 'Songs exported.' });
    } catch (e) {
      toast({ text: errorText(e) });
    }
  };
  const importAll = async () => {
    try {
      const file = await pickTextFile();
      if (!file || !('text' in file)) return;
      const r = await store.importJson(file.text);
      toast({ text: `Imported ${r.added} song${r.added === 1 ? '' : 's'}${r.skipped ? `, skipped ${r.skipped} already saved` : ''}.` }, 8000);
    } catch (e) {
      toast({ text: errorText(e) });
    }
  };

  // Keyboard: / searches, ? shows help.
  useEffect(() => {
    const on = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null;
      if (modal || e.ctrlKey || e.metaKey || e.altKey) return;
      if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT')) return;
      if (e.key === '/') document.getElementById('song-search')?.focus();
      else if (e.key === '?') setModal({ kind: 'help' });
      else return;
      e.preventDefault();
    };
    window.addEventListener('keydown', on);
    return () => window.removeEventListener('keydown', on);
  }, [modal]);

  const opened = modal?.kind === 'open' ? songs.find((s) => s.id === modal.id) : undefined;

  const facetNav = (title: string, key: keyof Filters, counts: Map<string, number>, show: (k: string) => string, order?: string[]) => {
    const keys = (order ?? [...counts.keys()].sort((a, b) => (counts.get(b) ?? 0) - (counts.get(a) ?? 0))).filter((k) => counts.get(k));
    if (!keys.length) return null;
    const value = f[key] as string;
    return (
      <div className="nav-group">
        <div className="nav-heading">{title}</div>
        {keys.map((k) => (
          <button type="button" key={k} className="nav-item" aria-pressed={value === k} onClick={() => setF({ ...f, [key]: value === k ? '' : k })}>
            <span className="label ellipsis">{show(k)}</span>
            <span className="count">{counts.get(k)}</span>
          </button>
        ))}
      </div>
    );
  };

  return (
    <div className="app">
      <Header
        mode="songs"
        setMode={shell.setMode}
        theme={theme}
        toggleTheme={() => setThemePref(theme === 'dark' ? 'light' : 'dark')}
        onQuickAdd={quickAdd}
        onAddMany={() => {}}
        onHelp={() => setModal({ kind: 'help' })}
        onSettings={() => setModal({ kind: 'settings' })}
      />
      <div className="body">
        <nav className="sidebar" aria-label="Songs">
          <div className="nav-group">
            {STATUS_FILTERS.map((s) => (
              <button type="button" key={s} className="nav-item" aria-pressed={status === s} onClick={() => setStatus(s)}>
                <span className="label">{s === 'all' ? 'All songs' : LISTEN_LABELS[s]}</span>
                <span className="count">{s === 'all' ? songs.length : facets.status.get(s) ?? ''}</span>
              </button>
            ))}
          </div>
          {facetNav('Language', 'language', facets.languages, languageLabel, [...Object.keys(LANGUAGES), ...[...facets.languages.keys()].filter((k) => !LANGUAGES[k])])}
          {facetNav('Decade', 'decade', facets.decades, (k) => k, [...facets.decades.keys()].sort().reverse())}
          {facetNav('Genre', 'genre', facets.genres, (k) => SONG_GENRES[k as SongGenre] ?? k)}
          {facetNav('Singer or band', 'artist', facets.artists, (k) => k)}
          {facetNav('Composer', 'composer', facets.composers, (k) => k)}
          <div className="nav-group media-tools">
            <button type="button" className="btn" onClick={() => void addTop()} title={`Adds the ${topCount} starter songs; songs you already have are skipped`}><IconStar size={14} />Add the starter list</button>
            <button type="button" className="btn" onClick={() => setModal({ kind: 'edit', song: blankSong(), isNew: true })}>Add a song by hand</button>
          </div>
        </nav>

        <main className="main">
          <div className="toolbar">
            <div className="search">
              <IconSearch />
              <label htmlFor="song-search" className="sr-only">Search songs</label>
              <input id="song-search" className="input" type="search" placeholder="Search songs, artists, albums and films" value={query} onChange={(e) => setQuery(e.target.value)} />
            </div>
            <label className="sort">
              Sort
              <select className="select" value={sort} onChange={(e) => setSort(e.target.value as SortKey)}>
                {(Object.keys(SORTS) as SortKey[]).map((k) => <option key={k} value={k}>{SORTS[k]}</option>)}
              </select>
            </label>
            {anyFilter && <button type="button" className="btn btn-sm" onClick={() => setF(NO_FILTERS)}>Clear filters</button>}
            {store.canFetch && pending.length + failed.length > 0 && !store.progress && (
              <button type="button" className="btn btn-sm" onClick={() => void store.fetchDetails([...pending, ...failed].map((s) => s.id))} title="Look up songs whose videos and links are missing">
                <IconRefresh size={13} />Look up {pending.length + failed.length} missing
              </button>
            )}
            <span className="result-count">{items.length.toLocaleString()} {items.length === 1 ? 'song' : 'songs'}</span>
          </div>
          {store.lastError && !store.progress && failed.length > 0 && (
            <div className="note">Couldn’t look up {failed.length} song{failed.length === 1 ? '' : 's'}: {store.lastError}. Use “Look up {pending.length + failed.length} missing” to try again.</div>
          )}

          {store.progress && (
            <div className="banner">
              <span className="grow">Looking up videos and links: {store.progress.done} of {store.progress.total}</span>
              <div className="progress"><div style={{ width: `${(100 * store.progress.done) / Math.max(1, store.progress.total)}%` }} /></div>
            </div>
          )}

          {!songs.length ? (
            <div className="empty">
              <h2>Your songs</h2>
              <span>Start with {topCount} well-known songs in English, Tamil, Hindi, Malayalam, Telugu, Spanish and Korean, plus independent songs from around the world, each with its video and music links. Or add any song by name, or by pasting a YouTube or Spotify link.</span>
              <div className="chips">
                <button type="button" className="btn btn-primary" onClick={() => void addTop()}><IconStar size={14} />Add the starter list</button>
                <button type="button" className="btn" onClick={() => (store.canFetch ? setModal({ kind: 'add', text: '' }) : setModal({ kind: 'edit', song: blankSong(), isNew: true }))}>Add a song</button>
              </div>
              {!isTauri() && <span className="hint">Videos and links are looked up in the desktop app only.</span>}
            </div>
          ) : !items.length ? (
            <div className="empty"><h2>Nothing matches</h2><span>Try another search or clear the filters.</span></div>
          ) : (
            <div className={`mgrid${density === 'compact' ? ' compact' : ''}`}>
              {items.slice(0, limit).map((s) => (
                <article className="mcard" key={s.id}>
                  <button type="button" className="mcard-open" onClick={() => setModal({ kind: 'open', id: s.id })} title={s.summary || `${s.title}${s.artist ? ` by ${s.artist}` : ''}`}>
                    <div className="mposter sposter">
                      <Poster url={songCover(s)} title={s.title} className="mposter-img" />
                      {s.rank != null && sort === 'rank' && <span className="mbadge">#{s.rank}</span>}
                      {store.fetching.has(s.id) && <span className="mbadge busy">…</span>}
                      {s.status !== 'none' && <span className={`mstatus ${s.status === 'loved' ? 'finished' : 'want'}`}>{LISTEN_LABELS[s.status]}</span>}
                    </div>
                    <div className="mcard-body">
                      <b className="mcard-title">{s.title}</b>
                      <span className="hint ellipsis">{s.artist || 'Unknown artist'}</span>
                      <span className="mproviders ellipsis">{[s.album, s.year, s.language ? languageLabel(s.language) : ''].filter(Boolean).join(' · ')}</span>
                    </div>
                  </button>
                  <div className="card-actions">
                    <button type="button" aria-pressed={s.status === 'loved'} title={s.status === 'loved' ? 'Remove from loved' : 'Love it'} aria-label="Loved" onClick={() => void store.update(s.id, { status: s.status === 'loved' ? 'none' : 'loved' })}><IconStar size={14} /></button>
                    <button type="button" aria-pressed={s.status === 'later'} title={s.status === 'later' ? 'Remove from listen later' : 'Listen later'} aria-label="Listen later" onClick={() => void store.update(s.id, { status: s.status === 'later' ? 'none' : 'later' })}><IconClock size={14} /></button>
                  </div>
                </article>
              ))}
            </div>
          )}
          {items.length > limit && <ShowMore left={items.length - limit} noun="songs" onMore={() => setLimit((l) => l + PAGE)} />}
        </main>
      </div>

      {modal?.kind === 'add' && (
        <SongAddDialog initialText={modal.text} onClose={() => setModal(null)} onAdded={added} onManual={(song) => setModal({ kind: 'edit', song, isNew: true })} />
      )}
      {modal?.kind === 'edit' && (
        <SongEditDialog
          song={modal.song}
          isNew={modal.isNew}
          onClose={() => setModal(modal.isNew ? null : { kind: 'open', id: modal.song.id })}
          onSaved={(song) => setModal({ kind: 'open', id: song.id })}
        />
      )}
      {opened && <SongDetail key={opened.id} song={opened} onClose={() => setModal(null)} onEdit={() => setModal({ kind: 'edit', song: opened, isNew: false })} />}
      {modal?.kind === 'settings' && (
        <SettingsDialog
          onClose={() => setModal(null)}
          theme={shell.themePref}
          setTheme={setThemePref}
          density={density}
          setDensity={setDensity}
          data={{
            label: 'Import and export songs',
            hint: 'A JSON file with every song, its links, status and your notes.',
            onImport: () => { setModal(null); void importAll(); },
            onExport: () => { setModal(null); void exportAll(); },
          }}
        />
      )}
      {modal?.kind === 'help' && <ShortcutsDialog onClose={() => setModal(null)} />}
    </div>
  );
}

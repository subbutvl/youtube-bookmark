import { useEffect, useId, useRef, useState } from 'react';
import { youtubeId } from '../lib/game-types';
import { wikiTitleFromUrl } from '../lib/game-sources';
import { songLinks, spotifyTrackUrl } from '../lib/song-sources';
import type { SongCandidate } from '../lib/song-store';
import { blankSong, LANGUAGES, languageLabel, LISTEN_LABELS, SONG_GENRES, songCover, type ListenStatus, type Song, type SongGenre } from '../lib/song-types';
import { parseLink } from '../lib/link-url';
import { openExternal } from '../lib/platform';
import { errorText, useEscape, useSongStore, useToast } from '../state';
import { Dialog } from './Dialog';
import { IconClose, IconEdit, IconExternal, IconPlus, IconRefresh, IconSearch, IconTrash } from './Icons';
import { Poster } from './MediaDialogs';

function Toggles<T extends string>({ all, value, onChange, label }: { all: Record<T, string>; value: T[]; onChange: (v: T[]) => void; label: string }) {
  return (
    <div className="chips game-toggles" role="group" aria-label={label}>
      {(Object.keys(all) as T[]).map((k) => (
        <button
          type="button"
          key={k}
          className="chip"
          aria-pressed={value.includes(k)}
          onClick={() => onChange(value.includes(k) ? value.filter((x) => x !== k) : (Object.keys(all) as T[]).filter((x) => x === k || value.includes(x)))}
        >
          {all[k]}
        </button>
      ))}
    </div>
  );
}

interface AddProps {
  initialText: string;
  onClose: () => void;
  onAdded: (song: Song, existed: boolean) => void;
  onManual: (draft: Song) => void;
}

/** Search Wikipedia and YouTube for a song, then pick it; or add it by hand. A pasted YouTube or Spotify link opens the form filled in. */
export function SongAddDialog({ initialText, onClose, onAdded, onManual }: AddProps) {
  const store = useSongStore();
  const [text, setText] = useState(initialText);
  const [results, setResults] = useState<SongCandidate[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [adding, setAdding] = useState('');
  const [error, setError] = useState('');
  const asked = useRef('');

  const run = async (q = text) => {
    const t = q.trim();
    if (!t) return;
    asked.current = t;
    setBusy(true);
    setError('');
    try {
      const r = await store.search(t);
      if (asked.current !== t) return;
      if (r.draft) {
        onManual(r.draft);
        return;
      }
      setResults(r.candidates);
    } catch (e) {
      if (asked.current === t) setError(`Couldn’t search: ${errorText(e)}`);
    } finally {
      if (asked.current === t) setBusy(false);
    }
  };

  useEffect(() => {
    if (text.trim()) void run();
    // Only the first text searches by itself; later searches wait for Enter.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const pick = async (c: SongCandidate) => {
    const key = c.source === 'youtube' ? c.videoId : c.title;
    setAdding(key);
    setError('');
    try {
      const r = c.source === 'youtube' ? await store.addFromVideo(c) : await store.addFromArticle(c.title);
      onAdded(r.song, r.existed);
    } catch (e) {
      setError(errorText(e));
    } finally {
      setAdding('');
    }
  };

  const manual = () => {
    const t = text.trim();
    const link = parseLink(t);
    const wiki = link && /wikipedia\.org/.test(link.url) ? link.url : '';
    const vid = link ? youtubeId(t) : '';
    const spotify = spotifyTrackUrl(t);
    onManual(blankSong({
      title: wiki ? wikiTitleFromUrl(wiki).replace(/\s*\([^)]*\)\s*$/, '') : link ? '' : t,
      wikiUrl: wiki,
      videoId: vid,
      spotifyUrl: spotify,
    }));
  };

  const wiki = results?.filter((c) => c.source === 'wiki') ?? [];
  const yt = results?.filter((c) => c.source === 'youtube') ?? [];
  const row = (c: SongCandidate) => {
    const key = c.source === 'youtube' ? c.videoId : c.title;
    return (
      <div className="list-row" key={`${c.source}:${key}`}>
        <Poster url={c.thumbUrl} title={c.title} className={c.source === 'youtube' ? 'mthumb sthumb-wide' : 'mthumb'} />
        <span className="grow">
          <b>{c.title}</b>
          <span className="hint" style={{ display: 'block' }}>{c.description}</span>
        </span>
        {c.source === 'youtube' && <button type="button" className="btn btn-sm" onClick={() => void openExternal(`https://www.youtube.com/watch?v=${c.videoId}`)} title="Open on YouTube"><IconExternal size={13} /></button>}
        <button type="button" className="btn btn-sm btn-primary" disabled={!!adding} onClick={() => void pick(c)}>{adding === key ? 'Adding…' : 'Add'}</button>
      </div>
    );
  };

  return (
    <Dialog
      title="Add a song"
      onClose={onClose}
      variant="wide"
      footer={
        <>
          <span className="hint">Details come from Wikipedia, Wikidata and YouTube. Anything can be edited later.</span>
          <span className="spacer" />
          <button type="button" className="btn" onClick={manual}><IconPlus size={14} />Add by hand</button>
        </>
      }
    >
      <div className="dialog-body">
        <form className="toolbar" onSubmit={(e) => { e.preventDefault(); void run(); }}>
          <div className="search" style={{ maxWidth: 'none' }}>
            <IconSearch />
            <label htmlFor="song-q" className="sr-only">Song name, or a YouTube, Spotify or Wikipedia link</label>
            <input id="song-q" className="input" autoFocus placeholder="Song name (add the singer or film to narrow it), or a YouTube, Spotify or Wikipedia link" value={text} onChange={(e) => setText(e.target.value)} />
          </div>
          <button type="submit" className="btn" disabled={!text.trim() || busy}>{busy ? 'Searching…' : 'Search'}</button>
        </form>
        {error && <div className="error">{error}</div>}
        {results && !results.length && !busy && <div className="hint">Nothing found. Try another spelling, or add it by hand.</div>}
        {wiki.length > 0 && (
          <>
            <h3 className="list-heading">On Wikipedia</h3>
            <div className="list">{wiki.map(row)}</div>
          </>
        )}
        {yt.length > 0 && (
          <>
            <h3 className="list-heading">On YouTube</h3>
            <div className="list">{yt.map(row)}</div>
          </>
        )}
      </div>
    </Dialog>
  );
}

const num = (s: string) => {
  const n = Number(s.trim());
  return s.trim() && Number.isFinite(n) ? n : null;
};

/** Add a song by hand, or change any of its details. */
export function SongEditDialog({ song, isNew, onClose, onSaved }: { song: Song; isNew: boolean; onClose: () => void; onSaved: (song: Song) => void }) {
  const store = useSongStore();
  const [d, setD] = useState({
    title: song.title,
    artist: song.artist,
    album: song.album,
    year: song.year?.toString() ?? '',
    language: song.language,
    composer: song.composer,
    lyricist: song.lyricist,
    video: song.videoId ? `https://www.youtube.com/watch?v=${song.videoId}` : '',
    spotifyUrl: song.spotifyUrl,
    wikiUrl: song.wikiUrl,
    coverUrl: song.coverUrl,
    summary: song.summary,
  });
  const [genres, setGenres] = useState<SongGenre[]>(song.genres);
  const [error, setError] = useState('');
  const set = (k: keyof typeof d) => (e: { target: { value: string } }) => setD((x) => ({ ...x, [k]: e.target.value }));

  const link = (label: string, v: string, host?: RegExp): string | null => {
    if (!v.trim()) return '';
    const p = parseLink(v.trim());
    if (!p || (host && !host.test(new URL(p.url).hostname))) {
      setError(`The ${label} field takes a web link${host ? ` to ${label}` : ''}.`);
      return null;
    }
    return p.url;
  };

  const save = async () => {
    setError('');
    if (!d.title.trim()) return setError('A name is needed.');
    const spotifyUrl = link('Spotify', d.spotifyUrl, /(^|\.)spotify\.com$/);
    const wikiUrl = link('Wikipedia', d.wikiUrl, /(^|\.)wikipedia\.org$/);
    const coverUrl = link('cover image', d.coverUrl);
    if (spotifyUrl == null || wikiUrl == null || coverUrl == null) return;
    const videoId = d.video.trim() ? youtubeId(d.video) : '';
    if (d.video.trim() && !videoId) return setError('The video must be a YouTube link.');
    const patch: Partial<Song> = {
      title: d.title.trim(),
      artist: d.artist.trim(),
      album: d.album.trim(),
      year: num(d.year),
      language: d.language.trim(),
      composer: d.composer.trim(),
      lyricist: d.lyricist.trim(),
      genres,
      videoId,
      spotifyUrl,
      wikiUrl,
      coverUrl,
      summary: d.summary.trim(),
    };
    try {
      if (isNew) {
        const r = await store.addManual({ ...song, ...patch });
        if (r.existed) return setError(`“${r.song.title}” is already saved.`);
        onSaved(r.song);
      } else {
        await store.update(song.id, patch);
        onSaved({ ...song, ...patch });
      }
    } catch (e) {
      setError(errorText(e));
    }
  };

  const preview = songCover({ coverUrl: d.coverUrl, videoId: youtubeId(d.video) });

  return (
    <Dialog
      title={isNew ? 'Add a song by hand' : `Edit “${song.title}”`}
      onClose={onClose}
      variant="wide"
      footer={
        <>
          {error && <span className="error">{error}</span>}
          <span className="spacer" />
          <button type="button" className="btn" onClick={onClose}>Cancel</button>
          <button type="button" className="btn btn-primary" onClick={() => void save()}>{isNew ? 'Add' : 'Save'}</button>
        </>
      }
    >
      <div className="dialog-body media-edit">
        <div className="media-edit-poster">
          <Poster url={preview} title={d.title} className="mposter-lg scover" />
        </div>
        <div className="media-edit-fields">
          <label className="field">Name<input className="input" autoFocus value={d.title} onChange={set('title')} /></label>
          <div className="two-col">
            <label className="field">Singers or band<input className="input" value={d.artist} onChange={set('artist')} placeholder="e.g. S. P. Balasubrahmanyam, K. S. Chithra" /></label>
            <label className="field">Album or film<input className="input" value={d.album} onChange={set('album')} /></label>
          </div>
          <div className="three-col">
            <label className="field">Year<input className="input" inputMode="numeric" value={d.year} onChange={set('year')} placeholder="e.g. 1992" /></label>
            <label className="field">Language
              <select className="select" value={d.language} onChange={set('language')}>
                <option value="">Not set</option>
                {d.language && !LANGUAGES[d.language] && <option value={d.language}>{d.language}</option>}
                {Object.entries(LANGUAGES).map(([code, name]) => <option key={code} value={code}>{name}</option>)}
              </select>
            </label>
            <label className="field">Composer / music director<input className="input" value={d.composer} onChange={set('composer')} /></label>
          </div>
          <label className="field">Lyricist<input className="input" value={d.lyricist} onChange={set('lyricist')} /></label>
          <div className="field">Genres<Toggles all={SONG_GENRES} value={genres} onChange={setGenres} label="Genres" /></div>
          <div className="two-col">
            <label className="field">YouTube video<input className="input" value={d.video} onChange={set('video')} placeholder="https://www.youtube.com/watch?v=…" /></label>
            <label className="field">Spotify<input className="input" value={d.spotifyUrl} onChange={set('spotifyUrl')} placeholder="https://open.spotify.com/track/…" /></label>
            <label className="field">Wikipedia article<input className="input" value={d.wikiUrl} onChange={set('wikiUrl')} placeholder="https://en.wikipedia.org/wiki/…" /></label>
            <label className="field">Cover image<input className="input" value={d.coverUrl} onChange={set('coverUrl')} placeholder="Image link (optional; the video’s picture is used otherwise)" /></label>
          </div>
          <label className="field">About<textarea className="textarea" rows={3} value={d.summary} onChange={set('summary')} /></label>
          <span className="hint">These links stay with the song; they’re never added to the Links, YouTube or Wikipedia tabs.</span>
        </div>
      </div>
    </Dialog>
  );
}

const STATUSES: ListenStatus[] = ['loved', 'later'];

/** A song's page: cover, details, status, its video, links and notes. */
export function SongDetail({ song, onClose, onEdit }: { song: Song; onClose: () => void; onEdit: () => void }) {
  const store = useSongStore();
  const toast = useToast();
  const id = useId();
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [videoState, setVideoState] = useState<'idle' | 'looking' | 'none'>('idle');
  const [notes, setNotes] = useState(song.notes);
  const [link, setLink] = useState('');
  const [videoInput, setVideoInput] = useState('');
  useEscape(onClose);
  const fetching = store.fetching.has(song.id);

  // The video is looked for on YouTube the first time the page is opened.
  useEffect(() => {
    if (song.videoId || !store.canFetch || store.fetching.has(song.id)) return;
    let live = true;
    setVideoState('looking');
    store.fetchVideo(song.id).then(
      (v) => live && setVideoState(v ? 'idle' : 'none'),
      () => live && setVideoState('none'),
    );
    return () => {
      live = false;
    };
  }, [store, song.id, song.videoId]);

  useEffect(() => setNotes(song.notes), [song.id, song.notes]);

  const patch = (p: Partial<Song>) => void store.update(song.id, p).catch((e) => toast({ text: errorText(e) }));

  const addOwnLink = () => {
    const p = parseLink(link.trim());
    if (!p) return toast({ text: 'That isn’t a web link.' });
    if (!song.links.some((l) => l.url === p.url)) patch({ links: [...song.links, { label: new URL(p.url).hostname.replace(/^www\./, ''), url: p.url }] });
    setLink('');
  };

  const setVideo = () => {
    const v = youtubeId(videoInput);
    if (!v) return toast({ text: 'Paste a YouTube video link.' });
    patch({ videoId: v });
    setVideoInput('');
  };

  const meta = [song.artist, song.album, song.year, song.language ? languageLabel(song.language) : ''].filter(Boolean);
  const credits = [song.composer ? `Music: ${song.composer}` : '', song.lyricist ? `Lyrics: ${song.lyricist}` : ''].filter(Boolean);
  const shown = songLinks(song);

  return (
    <div className="overlay right" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <section className="dialog drawer media-drawer" role="dialog" aria-modal="true" aria-labelledby={id}>
        <div className="dialog-head">
          <h2 id={id}>{song.title}</h2>
          <button type="button" className="icon-btn sm" aria-label="Close" onClick={onClose}><IconClose /></button>
        </div>
        <div className="dialog-body">
          <div className="md-top">
            <Poster url={songCover(song)} title={song.title} className="mposter-lg scover" />
            <div className="md-info">
              <div className="hint">{meta.join(' · ')}{song.rank ? ` · #${song.rank} in the starter list` : ''}</div>
              {credits.length > 0 && <div className="hint">{credits.join(' · ')}</div>}
              {song.genres.length > 0 && (
                <div className="chips">{song.genres.map((g) => <span className="chip muted" key={g}>{SONG_GENRES[g]}</span>)}</div>
              )}
              <div className="md-scores">
                <label className="score mine">
                  My rating
                  <select className="select" value={song.myRating ?? ''} onChange={(e) => patch({ myRating: e.target.value ? Number(e.target.value) : null })}>
                    <option value="">–</option>
                    {[10, 9, 8, 7, 6, 5, 4, 3, 2, 1].map((n) => <option key={n} value={n}>{n}</option>)}
                  </select>
                </label>
              </div>
              <div className="seg" role="group" aria-label="Status">
                {STATUSES.map((s) => (
                  <button type="button" key={s} aria-pressed={song.status === s} onClick={() => patch({ status: song.status === s ? 'none' : s })}>{LISTEN_LABELS[s]}</button>
                ))}
              </div>
              {song.summary ? <p className="md-synopsis">{song.summary}</p> : fetching ? <p className="hint">Looking up details…</p> : null}
            </div>
          </div>

          <section className="md-section">
            <h3>Video</h3>
            {song.videoId ? (
              <div className="md-trailer">
                <iframe
                  src={`https://www.youtube-nocookie.com/embed/${encodeURIComponent(song.videoId)}?rel=0&playsinline=1`}
                  title={song.title}
                  allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
                  allowFullScreen
                  referrerPolicy="strict-origin-when-cross-origin"
                />
              </div>
            ) : (
              <span className="hint">{videoState === 'looking' || fetching ? 'Looking for the song on YouTube…' : 'No video found.'}</span>
            )}
            <div className="md-inline">
              <input className="input" placeholder={song.videoId ? 'Wrong video? Paste another YouTube link' : 'Paste a YouTube link'} value={videoInput} onChange={(e) => setVideoInput(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && setVideo()} />
              <button type="button" className="btn btn-sm" disabled={!videoInput.trim()} onClick={setVideo}>Use</button>
              <button type="button" className="btn btn-sm" onClick={() => void openExternal(`https://www.youtube.com/results?search_query=${encodeURIComponent(`${song.title} ${song.artist} ${song.language !== 'en' ? song.album : ''} song`)}`)}><IconSearch size={13} />Search YouTube</button>
              {song.videoId && <button type="button" className="btn btn-sm" onClick={() => void openExternal(`https://www.youtube.com/watch?v=${song.videoId}`)}><IconExternal size={13} />Open</button>}
            </div>
          </section>

          <section className="md-section">
            <h3>Listen and read</h3>
            <div className="md-links">
              {shown.map((l) => (
                <span className={`chip${l.found ? '' : ' muted'}`} key={l.url}>
                  <button type="button" className="btn-link" onClick={() => void openExternal(l.url)} title={l.url}>{!l.found && <IconSearch size={12} />}{l.label}</button>
                </span>
              ))}
              {song.links.map((l) => (
                <span className="chip" key={l.url}>
                  <button type="button" className="btn-link" onClick={() => void openExternal(l.url)} title={l.url}>{l.label}</button>
                  <button type="button" className="icon-btn sm" aria-label={`Remove ${l.label}`} onClick={() => patch({ links: song.links.filter((x) => x.url !== l.url) })}><IconClose size={12} /></button>
                </span>
              ))}
            </div>
            <div className="md-inline">
              <input className="input grow" placeholder="Add a link (a live version, a cover, the lyrics page…)" value={link} onChange={(e) => setLink(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && addOwnLink()} />
              <button type="button" className="btn btn-sm" disabled={!link.trim()} onClick={addOwnLink}><IconPlus size={13} />Add</button>
            </div>
            <span className="hint">Links here belong to this song only. They aren’t added to the Links, YouTube or Wikipedia tabs.</span>
          </section>

          <section className="md-section">
            <h3>Notes</h3>
            <textarea className="textarea" rows={3} value={notes} onChange={(e) => setNotes(e.target.value)} onBlur={() => notes !== song.notes && patch({ notes })} placeholder="Why you like it, a favourite version, the playlist it belongs in…" />
          </section>
        </div>
        <div className="dialog-foot">
          <button
            type="button"
            className={`btn${confirmDelete ? ' btn-danger' : ''}`}
            onBlur={() => setConfirmDelete(false)}
            onClick={() => (confirmDelete ? void store.remove([song.id]).then((gone) => { toast({ text: `Deleted ${song.title}.`, action: { label: 'Undo', run: () => void store.restore(gone) } }, 7000); onClose(); }) : setConfirmDelete(true))}
          >
            <IconTrash size={14} />{confirmDelete ? 'Click again to delete' : 'Delete'}
          </button>
          <span className="spacer" />
          <button type="button" className="btn" disabled={!store.canFetch || fetching} onClick={() => void store.fetchDetails([song.id])}><IconRefresh size={14} />{fetching ? 'Updating…' : 'Update details'}</button>
          <button type="button" className="btn btn-primary" onClick={onEdit}><IconEdit size={14} />Edit</button>
        </div>
      </section>
    </div>
  );
}

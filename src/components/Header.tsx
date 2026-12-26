import { useMemo, useState, type FormEvent, type ReactNode } from 'react';
import { MODES, useGames, useLibrary, useLinks, useMedia, useReading, useRss, useSongs, type Mode } from '../state';

/** Icons for the tab menu, shown when Settings has it as icons (or icons and text). */
const TAB_ICONS: Record<Mode, ReactNode> = {
  youtube: <IconYouTube size={17} />,
  links: <IconLink size={16} />,
  git: <IconGit size={16} />,
  wiki: <IconWiki size={16} />,
  rss: <IconRss size={16} />,
  movies: <IconFilm size={16} />,
  tv: <IconTv size={16} />,
  books: <IconBook size={16} />,
  games: <IconGamepad size={17} />,
  songs: <IconMusic size={16} />,
};
import { IconBook, IconBookmark, IconFilm, IconGamepad, IconGit, IconLink, IconList, IconMoon, IconMusic, IconPlus, IconRss, IconSearch, IconSettings, IconSun, IconTv, IconWiki, IconYouTube } from './Icons';
import { openSearchAll } from './SearchAll';
import { WindowControls } from './WindowControls';

interface Props {
  mode: Mode;
  setMode: (m: Mode) => void;
  theme: 'light' | 'dark';
  toggleTheme: () => void;
  /** Adds what was typed; resolves true when the box should be cleared. */
  onQuickAdd: (text: string) => Promise<boolean>;
  onAddMany: (text: string) => void;
  onHelp: () => void;
  onSettings?: () => void;
}

const PLACEHOLDERS: Partial<Record<Mode, string>> = {
  youtube: 'Paste a YouTube link and press Enter. Other links go to their own tab',
  links: 'Paste any link and press Enter. YouTube, Git and Wikipedia links go to their own tabs',
  git: 'Paste a GitHub, GitLab or other repository link and press Enter',
  wiki: 'Paste a Wikipedia link and press Enter',
  rss: 'Paste a feed or a site’s address to subscribe, and press Enter',
  movies: 'Type a movie name (any language) or paste an IMDb, Wikipedia or JustWatch link',
  tv: 'Type a TV show name (any language) or paste an IMDb, Wikipedia or JustWatch link',
  games: 'Type a game’s name, or paste its Wikipedia link, and press Enter',
  books: 'Type a book, comic or magazine name, or paste its Wikipedia link, and press Enter',
  songs: 'Type a song’s name, or paste a YouTube, Spotify or Wikipedia link, and press Enter',
};

/** The title bar shared by both libraries: mode switch, add box, import/export, help, settings and window buttons. */
export function Header({ mode, setMode, theme, toggleTheme, onQuickAdd, onAddMany, onHelp, onSettings }: Props) {
  const [text, setText] = useState('');
  const bookmarks = useLibrary().bookmarks.length;
  const links = useLinks().links;
  const items = useRss().items;
  const media = useMedia().items;
  const games = useGames().games.length;
  const books = useReading().items.length;
  const songs = useSongs().songs.length;
  const counts = useMemo(() => {
    const n: Partial<Record<Mode, number>> = { youtube: bookmarks, links: 0, git: 0, wiki: 0, movies: 0, tv: 0, games, books, songs };
    for (const m of media) n[m.kind === 'tv' ? 'tv' : 'movies']! += 1;
    for (const l of links) n[l.section] = (n[l.section] ?? 0) + 1;
    const unread = items.reduce((k, i) => k + (i.read ? 0 : 1), 0);
    if (unread) n.rss = unread;
    return n;
  }, [bookmarks, links, items, media, games, books, songs]);
  const canAdd = true;
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const t = text.trim();
    if (t && (await onQuickAdd(t))) setText('');
  };
  return (
    <header className="topbar" data-tauri-drag-region>
      <div className="brand" data-tauri-drag-region title="TubeMarks">
        <div className="brand-mark"><IconBookmark size={16} strokeWidth={2.4} /></div>
      </div>
      <div className="mode-switch" role="group" aria-label="Library">
        {MODES.map((m, i) => (
          <button type="button" key={m.id} aria-pressed={mode === m.id} onClick={() => setMode(m.id)} aria-label={m.label} data-tip={`${m.label}${m.id === 'rss' && counts.rss ? `: ${counts.rss} unread` : ''} (Ctrl+${(i + 1) % 10})`}>
            <span className="tab-icon">{TAB_ICONS[m.id]}</span>
            <span className="tab-label">{m.label}</span>
            {counts[m.id] != null && <span className="count">{counts[m.id]!.toLocaleString()}</span>}
          </button>
        ))}
      </div>
      <form className="addform" onSubmit={submit}>
        <label htmlFor="quick-add" className="sr-only">Add a link</label>
        <input
          id="quick-add"
          className="input"
          style={{ flex: 1, background: 'var(--bg)' }}
          placeholder={PLACEHOLDERS[mode] ?? 'Nothing to add here yet'}
          disabled={!canAdd}
          value={text}
          onChange={(e) => setText(e.target.value)}
        />
        <button type="submit" className="btn btn-primary" disabled={!canAdd}><IconPlus /><span className="btn-label">Add</span></button>
        <button type="button" className="btn" disabled={!canAdd || mode === 'rss' || mode === 'games' || mode === 'books' || mode === 'songs'} onClick={() => { onAddMany(text.trim()); setText(''); }} title="Add several at once (Ctrl+Shift+N)" aria-label="Add many"><IconList size={15} /><span className="btn-label">Add many</span></button>
      </form>
      <div className="topbar-actions" data-tauri-drag-region>
        <button type="button" className="icon-btn" aria-label="Search every tab" title="Search every tab (Ctrl+K)" onClick={openSearchAll}><IconSearch size={18} /></button>
        <button
          type="button"
          className="icon-btn"
          aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
          title={theme === 'dark' ? 'Light mode' : 'Dark mode'}
          onClick={toggleTheme}
        >
          {theme === 'dark' ? <IconSun size={18} /> : <IconMoon size={18} />}
        </button>
        <button type="button" className="icon-btn" aria-label="Help and keyboard shortcuts" title="Help and shortcuts (?)" onClick={onHelp}>?</button>
        <button type="button" className="icon-btn" aria-label="Settings" title="Settings (Ctrl+,)" onClick={onSettings} disabled={!onSettings}><IconSettings size={18} /></button>
      </div>
      <WindowControls />
    </header>
  );
}

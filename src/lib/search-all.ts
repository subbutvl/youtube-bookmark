import type { Game } from './game-types';
import type { Link } from './link-types';
import type { MediaItem } from './media-types';
import { READ_LABELS, type ReadItem, type ReadKind } from './read-types';
import type { RssFeed, RssItem } from './rss-types';
import type { Song } from './song-types';
import type { Mode } from '../state';
import type { Bookmark } from './types';
import { fold } from './view';

/** One thing found by the search across every tab. */
export interface Hit {
  mode: Mode;
  id: string;
  title: string;
  /** A second line: channel, site, author, artist… */
  detail: string;
  /** Opens in the browser when picked with Shift, or when the tab can't show it. */
  url: string;
  /** Higher is better: title matches first. */
  score: number;
  /** Books, comics and magazines share a tab but are listed apart, since the tab shows one kind at a time. */
  kind?: ReadKind;
}

export interface HitGroup {
  mode: Mode;
  kind?: ReadKind;
  label: string;
  hits: Hit[];
  total: number;
}

export interface SearchSources {
  bookmarks: Bookmark[];
  links: Link[];
  feeds: RssFeed[];
  articles: RssItem[];
  media: MediaItem[];
  games: Game[];
  reads: ReadItem[];
  songs: Song[];
}

export const GROUP_LABEL: Partial<Record<Mode, string>> = {
  youtube: 'YouTube', links: 'Links', git: 'Git', wiki: 'Wikipedia', rss: 'RSS', movies: 'Movies', tv: 'TV Shows', books: 'Books', games: 'Games', songs: 'Songs',
};

/** Every word in the haystack; a word found in the title counts more. */
function score(words: string[], title: string, rest: string): number {
  const t = fold(title).trim();
  const all = `${t} ${fold(rest)}`;
  if (!words.every((w) => all.includes(w))) return 0;
  let s = 1;
  for (const w of words) if (t.includes(w)) s += 2;
  if (t.startsWith(words[0])) s += 1;
  if (t === words.join(' ')) s += 3;
  return s;
}

/** Searches every tab. Returns the best hits of each tab, best first, and how many each tab had in all. */
export function searchAll(src: SearchSources, query: string, perGroup = 6): { groups: HitGroup[] } {
  const words = fold(query).split(/\s+/).filter(Boolean);
  if (!words.length) return { groups: [] };
  const found = new Map<string, Hit[]>();
  const push = (h: Omit<Hit, 'score'>, title: string, rest: string) => {
    const s = score(words, title, rest);
    if (!s) return;
    const key = h.kind ? `${h.mode}:${h.kind}` : h.mode;
    found.set(key, [...(found.get(key) ?? []), { ...h, score: s }]);
  };
  for (const b of src.bookmarks) push({ mode: 'youtube', id: b.id, title: b.title || b.url, detail: b.channelName, url: b.url }, b.title, `${b.channelName} ${b.description} ${b.notes} ${b.url}`);
  for (const l of src.links) push({ mode: l.section, id: l.id, title: l.title || l.url, detail: l.domain, url: l.url }, l.title, `${l.domain} ${l.url} ${l.description} ${l.notes} ${l.groupName ?? ''}`);
  const feedTitle = new Map(src.feeds.map((f) => [f.id, f.title]));
  for (const f of src.feeds) if (!f.unfollowedAt) push({ mode: 'rss', id: `feed:${f.id}`, title: f.title, detail: 'Feed', url: f.siteUrl || f.url }, f.title, `${f.url} ${f.siteUrl} ${f.folder}`);
  for (const a of src.articles) push({ mode: 'rss', id: a.id, title: a.title || a.url, detail: feedTitle.get(a.feedId) ?? '', url: a.url }, a.title, `${a.summary} ${a.author} ${a.note ?? ''} ${(a.highlights ?? []).join(' ')}`);
  for (const m of src.media) push({ mode: m.kind === 'tv' ? 'tv' : 'movies', id: m.id, title: `${m.title}${m.year ? ` (${m.year})` : ''}`, detail: m.originalTitle && m.originalTitle !== m.title ? m.originalTitle : m.genres.join(', '), url: m.imdbId ? `https://www.imdb.com/title/${m.imdbId}/` : '' }, `${m.title} ${m.originalTitle}`, `${m.year ?? ''} ${m.synopsis} ${m.genres.join(' ')} ${m.language}`);
  for (const g of src.games) push({ mode: 'games', id: g.id, title: `${g.title}${g.year ? ` (${g.year})` : ''}`, detail: g.developer || g.genres.join(', '), url: g.wikiUrl || g.officialUrl }, g.title, `${g.year ?? ''} ${g.developer} ${g.genres.join(' ')} ${g.platforms.join(' ')} ${g.summary}`);
  for (const r of src.reads) push({ mode: 'books', kind: r.kind, id: r.id, title: r.title, detail: r.authors, url: '' }, `${r.title} ${r.originalTitle}`, `${r.authors} ${r.notes}`);
  for (const s of src.songs) push({ mode: 'songs', id: s.id, title: s.title, detail: [s.artist, s.album].filter(Boolean).join(' · '), url: s.videoId ? `https://www.youtube.com/watch?v=${s.videoId}` : s.spotifyUrl || s.wikiUrl }, s.title, `${s.artist} ${s.album} ${s.composer} ${s.lyricist} ${s.notes}`);
  const order = Object.keys(GROUP_LABEL) as Mode[];
  const groups: HitGroup[] = [...found.values()]
    .map((hits) => {
      const { mode, kind } = hits[0];
      return { mode, kind, label: kind ? READ_LABELS[kind] : GROUP_LABEL[mode] ?? mode, total: hits.length, hits: hits.sort((a, b) => b.score - a.score || a.title.localeCompare(b.title)).slice(0, perGroup) };
    })
    .sort((a, b) => b.hits[0].score - a.hits[0].score || order.indexOf(a.mode) - order.indexOf(b.mode));
  return { groups };
}

// ---------- asking a tab to show something ----------

export interface FocusRequest {
  mode: Mode;
  /** The item to show, or none to search the tab. */
  id?: string;
  query: string;
  /** For Books: which kind to show. */
  kind?: ReadKind;
}

let pending: FocusRequest | null = null;
const listeners = new Set<() => void>();

/** Asks the tab to show an item (it searches for it, or opens it). The tab takes it when it's showing. */
export function requestFocus(r: FocusRequest) {
  pending = r;
  for (const fn of listeners) fn();
}

/** The request for this tab, taken once. */
export function takeFocus(mode: Mode | Mode[]): FocusRequest | null {
  const modes = Array.isArray(mode) ? mode : [mode];
  if (!pending || !modes.includes(pending.mode)) return null;
  const r = pending;
  pending = null;
  return r;
}

export function onFocusRequest(fn: () => void) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

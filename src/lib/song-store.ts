import { wikidataLabels, wikiPages, wikiTitleFromUrl, wikiUrl, type WikiPage } from './game-sources';
import {
  findSongVideo, isSongPage, languageFrom, searchSongs, searchYouTube, songFacts, songGenresFrom, spotifyOembed, spotifyTrackUrl,
  youtubeOembed, type SongFacts, type SongFetchers, type VideoHit,
} from './song-sources';
import { blankSong, normSong, sameSong, SONG_GENRES, splitVideoTitle, type Song, type SongGenre, type SongLibrary } from './song-types';
import { youtubeId } from './game-types';
import { TOP_SONGS_TEXT } from './songs-top';
import type { SongStorage } from './storage';

const now = () => new Date().toISOString();
/** Songs looked up per round (one Wikipedia and one Wikidata request each, then a YouTube search for each song without a video). */
const BATCH = 20;
const PAUSE_MS = 1000;
/** Between YouTube searches, so YouTube doesn't take the app for a bot. */
const VIDEO_PAUSE_MS = 700;
const RETRY_WAITS = [5000, 20000, 60000];

const isGenre = (k: string): k is SongGenre => k in SONG_GENRES;

/** The starter list, parsed. Rank is the place in the list. */
export function topSongs(): Song[] {
  const base = Date.now();
  return TOP_SONGS_TEXT.trim().split('\n').filter((l) => l.trim() && !l.startsWith('#')).map((line, i) => {
    const [title, artist, year, language, genres, album, composer, article] = line.split('|').map((s) => s.trim());
    const at = new Date(base - i * 1000).toISOString();
    return blankSong({
      title,
      artist,
      year: Number(year) || null,
      language,
      genres: (genres ?? '').split(/\s+/).filter(isGenre),
      album: album ?? '',
      composer: composer ?? '',
      wikiUrl: article ? wikiUrl(article) : '',
      rank: i + 1,
      metadataStatus: 'pending',
      createdAt: at,
      updatedAt: at,
    });
  });
}

export interface SongProgress {
  done: number;
  total: number;
}

/** A song picked from a search, before it's saved. */
export type SongCandidate =
  | { source: 'wiki'; title: string; description: string; thumbUrl: string }
  | { source: 'youtube'; title: string; description: string; thumbUrl: string; videoId: string; channel: string };

/** The Songs tab's library, kept in memory and written through to storage. */
export class SongStore {
  private lib: SongLibrary = { songs: [] };
  private listeners = new Set<() => void>();
  /** Called with what a delete removed (for the Trash). */
  onRemoved?: (removed: Song[]) => void | Promise<void>;
  /** Called with the ids a restore brought back. */
  onRestored?: (ids: string[]) => void;
  fetching = new Set<string>();
  progress: SongProgress | null = null;
  lastError = '';
  private autoRetries = 0;

  constructor(
    private readonly storage: SongStorage,
    private readonly fetchers: SongFetchers | null,
    private readonly sleep: (ms: number) => Promise<void> = (ms) => new Promise((r) => setTimeout(r, ms)),
  ) {}

  async init() {
    this.lib = await this.storage.load();
    this.emit();
  }

  subscribe = (fn: () => void) => {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  };

  getSnapshot = () => this.lib;

  private emit() {
    this.lib = { ...this.lib };
    for (const fn of this.listeners) fn();
  }

  get canFetch() {
    return !!this.fetchers;
  }

  private need(): SongFetchers {
    if (!this.fetchers) throw new Error('Song details are looked up in the desktop app only.');
    return this.fetchers;
  }

  find(probe: Pick<Song, 'title' | 'artist'>, exceptId?: string): Song | undefined {
    return this.lib.songs.find((s) => s.id !== exceptId && sameSong(s, probe));
  }

  private async put(songs: Song[]) {
    if (!songs.length) return;
    await this.storage.save(songs);
    const byId = new Map(this.lib.songs.map((s) => [s.id, s]));
    for (const s of songs) byId.set(s.id, s);
    this.lib.songs = [...byId.values()];
    this.emit();
  }

  /** Adds the starter list (songs already saved are skipped) and looks up their videos and links. */
  async addTop(): Promise<{ added: number; skipped: number }> {
    const list = topSongs();
    const fresh: Song[] = [];
    for (const s of list) {
      const have = this.find(s);
      if (have) {
        if (have.rank == null) await this.put([fillBlank({ ...have, rank: s.rank }, s)]);
        continue;
      }
      fresh.push(s);
    }
    await this.put(fresh);
    void this.fetchDetails(fresh.map((s) => s.id));
    return { added: fresh.length, skipped: list.length - fresh.length };
  }

  /** Finds a song by name on Wikipedia and on YouTube, or reads a pasted Wikipedia, YouTube or Spotify link. */
  async search(q: string): Promise<{ candidates: SongCandidate[]; draft: Song | null }> {
    const f = this.need();
    const t = q.trim();
    if (!t) return { candidates: [], draft: null };
    const article = wikiTitleFromUrl(t);
    if (article) {
      const page = (await wikiPages(f, [article])).get(article);
      // An album, film or singer's article isn't offered as a song.
      return { candidates: page && isSongPage(page) ? [{ source: 'wiki', title: page.title, description: page.description, thumbUrl: page.imageUrl }] : [], draft: null };
    }
    const vid = /youtu\.?be/.test(t) || /^[\w-]{11}$/.test(t) ? youtubeId(t) : '';
    if (vid) {
      const o = await youtubeOembed(f, vid);
      const parts = o ? splitVideoTitle(o.title, o.channel) : { title: '', artist: '' };
      return { candidates: [], draft: blankSong({ ...parts, videoId: vid }) };
    }
    const spotify = spotifyTrackUrl(t);
    if (spotify) {
      const o = await spotifyOembed(f, spotify);
      return { candidates: [], draft: blankSong({ title: o?.title ?? '', spotifyUrl: spotify, coverUrl: o?.thumbUrl ?? '' }) };
    }
    const [wiki, yt] = await Promise.all([
      searchSongs(f, t, 5).catch(() => []),
      searchYouTube(f, t, 6).catch(() => [] as VideoHit[]),
    ]);
    return {
      candidates: [
        ...wiki.map((h): SongCandidate => ({ source: 'wiki', ...h })),
        ...yt.map((h): SongCandidate => ({ source: 'youtube', title: h.title, description: h.channel, thumbUrl: `https://i.ytimg.com/vi/${h.videoId}/mqdefault.jpg`, videoId: h.videoId, channel: h.channel })),
      ],
      draft: null,
    };
  }

  /** Saves the song a Wikipedia article is about, with what Wikidata knows. */
  async addFromArticle(article: string): Promise<{ song: Song; existed: boolean }> {
    const f = this.need();
    const page = (await wikiPages(f, [article])).get(article);
    if (!page) throw new Error('Couldn’t read that Wikipedia article.');
    const facts = page.qid ? (await songFacts(f, [page.qid])).get(page.qid) : undefined;
    const draft = await this.fromSources(page, facts);
    const existing = this.find(draft);
    if (existing) return { song: existing, existed: true };
    await this.put([draft]);
    return { song: draft, existed: false };
  }

  /** Saves a song picked from YouTube's results. */
  async addFromVideo(hit: { videoId: string; title: string; channel: string }): Promise<{ song: Song; existed: boolean }> {
    const draft = blankSong({ ...splitVideoTitle(hit.title, hit.channel), videoId: hit.videoId, metadataStatus: 'ok', fetchedAt: now() });
    return this.addManual(draft);
  }

  private async fromSources(page: WikiPage, facts: SongFacts | undefined): Promise<Song> {
    const title = page.title.replace(/\s*\((.* )?song\)$/, '');
    const s = applyFacts(blankSong({ title, metadataStatus: 'ok', fetchedAt: now() }), page, facts);
    if (!facts || !this.fetchers) return s;
    try {
      const labels = await wikidataLabels(this.fetchers, [...facts.performerIds, ...facts.composerIds, ...facts.lyricistIds, ...facts.albumIds.slice(0, 1), ...facts.genreIds, ...facts.languageIds]);
      const names = (qs: string[]) => qs.map((q) => labels.get(q) ?? '').filter(Boolean);
      return {
        ...s,
        artist: names(facts.performerIds).slice(0, 3).join(', '),
        composer: names(facts.composerIds).slice(0, 2).join(', '),
        lyricist: names(facts.lyricistIds).slice(0, 2).join(', '),
        album: names(facts.albumIds.slice(0, 1))[0] ?? '',
        genres: songGenresFrom(names(facts.genreIds)),
        language: languageFrom(names(facts.languageIds)) || 'en',
      };
    } catch {
      return s;
    }
  }

  async addManual(song: Song): Promise<{ song: Song; existed: boolean }> {
    const existing = this.find(song);
    if (existing) return { song: existing, existed: true };
    const s = { ...song, title: song.title.trim(), artist: song.artist.trim(), createdAt: now(), updatedAt: now() };
    await this.put([s]);
    return { song: s, existed: false };
  }

  async update(id: string, patch: Partial<Song>) {
    const old = this.lib.songs.find((s) => s.id === id);
    if (!old) return;
    const next = { ...old, ...patch, id, updatedAt: now() };
    const twin = 'title' in patch || 'artist' in patch ? this.find(next, id) : undefined;
    if (twin) throw new Error(`That would duplicate “${twin.title}”${twin.artist ? ` by ${twin.artist}` : ''}, which is already saved.`);
    // Shown at once, before the save finishes, so a second change right after (notes, then status) builds on this one.
    this.lib.songs = this.lib.songs.map((s) => (s.id === id ? next : s));
    this.emit();
    await this.storage.save([next]);
  }

  /** Deletes and returns what was removed, so it can be undone or kept in the Trash (unless `quiet`). */
  async remove(ids: string[], opts: { quiet?: boolean } = {}): Promise<Song[]> {
    if (!ids.length) return [];
    const drop = new Set(ids);
    const removed = this.lib.songs.filter((x) => drop.has(x.id));
    // Saved to the Trash first, so a failed save never loses the item.
    if (!opts.quiet && removed.length) await this.onRemoved?.(removed);
    await this.storage.delete(ids);
    this.lib.songs = this.lib.songs.filter((x) => !drop.has(x.id));
    this.emit();
    return removed;
  }

  /** Puts deleted entries back, as they were; any saved again since are skipped. Returns how many came back. */
  async restore(entries: Song[]): Promise<number> {
    const back = entries.filter((x) => !this.lib.songs.some((y) => y.id === x.id) && !this.find(x));
    await this.put(back);
    this.onRestored?.(entries.map((x) => x.id));
    return back.length;
  }

  /** Looks the songs up: their Wikipedia article and Wikidata item when they have one, then a video on YouTube. */
  async fetchDetails(ids: string[]) {
    if (!this.fetchers) return;
    const f = this.fetchers;
    const todo = ids.filter((id) => !this.fetching.has(id));
    if (!todo.length) return;
    for (const id of todo) this.fetching.add(id);
    this.progress = { done: 0, total: (this.progress?.total ?? 0) - (this.progress?.done ?? 0) + todo.length };
    this.lastError = '';
    this.emit();
    const refused: string[] = [];
    for (let i = 0; i < todo.length; i += BATCH) {
      const giveUp = !!this.lastError && i > 0;
      const batch = todo.map((id) => this.lib.songs.find((s) => s.id === id)).slice(i, i + BATCH).filter((s): s is Song => !!s);
      try {
        if (giveUp) throw new Error(this.lastError);
        let found: Map<string, WikiPage> | null = null;
        for (let attempt = 0; !found; attempt++) {
          try {
            found = await findArticles(f, batch);
          } catch (e) {
            if (attempt >= RETRY_WAITS.length) throw e;
            await this.sleep(RETRY_WAITS[attempt]);
          }
        }
        const pages = found;
        const facts = await songFacts(f, [...pages.values()].map((p) => p.qid)).catch(() => new Map<string, SongFacts>());
        // Each write starts from the song as it is now, so a status or note changed meanwhile stays.
        const current = (s: Song) => this.lib.songs.find((x) => x.id === s.id);
        let next = batch.flatMap((s) => {
          const cur = current(s);
          const page = pages.get(s.id);
          if (!cur) return [];
          return [page ? applyFacts(cur, page, page.qid ? facts.get(page.qid) : undefined) : cur];
        });
        await this.put(next.filter((s) => pages.has(s.id)));
        // Most film songs have no article: their video is the main thing found.
        let videoErrors = 0;
        for (const s of next) {
          if (s.videoId || !this.lib.songs.some((x) => x.id === s.id)) continue;
          try {
            const videoId = await findSongVideo(f, s);
            if (videoId) next = next.map((x) => (x.id === s.id ? { ...x, videoId } : x));
          } catch {
            videoErrors++;
          }
          await this.sleep(VIDEO_PAUSE_MS);
        }
        // Only the lookup's own fields are written, so a status or note changed meanwhile stays.
        const done = next.flatMap((s) => {
          const cur = this.lib.songs.find((x) => x.id === s.id);
          if (!cur) return [];
          const ok = !!s.videoId || pages.has(s.id) || videoErrors === 0;
          return [{ ...cur, videoId: cur.videoId || s.videoId, metadataStatus: ok ? ('ok' as const) : ('failed' as const), fetchedAt: now(), updatedAt: now() }];
        });
        await this.put(done);
        this.lastError = '';
      } catch (e) {
        if (!giveUp) this.lastError = e instanceof Error ? e.message : String(e);
        refused.push(...batch.map((s) => s.id));
        const failed = batch.flatMap((s) => this.lib.songs.filter((x) => x.id === s.id)).map((s) => ({ ...s, metadataStatus: 'failed' as const, fetchedAt: now() }));
        await this.put(failed).catch(() => {});
      } finally {
        for (const s of batch) this.fetching.delete(s.id);
        if (this.progress) this.progress = { ...this.progress, done: this.progress.done + batch.length };
        if (this.progress && this.progress.done >= this.progress.total) this.progress = null;
        this.emit();
      }
      if (i + BATCH < todo.length && !this.lastError) await this.sleep(PAUSE_MS);
    }
    for (const id of todo) this.fetching.delete(id);
    if (refused.length && this.autoRetries < 3) {
      this.autoRetries++;
      setTimeout(() => void this.fetchDetails(refused.filter((id) => this.lib.songs.some((s) => s.id === id && s.metadataStatus === 'failed'))), 2 * 60_000);
    }
  }

  /** At launch: looks up songs left half-done or whose lookup failed. */
  resume() {
    const left = this.lib.songs.filter((s) => s.metadataStatus === 'pending' || s.metadataStatus === 'failed');
    if (left.length) void this.fetchDetails(left.map((s) => s.id));
  }

  /** Finds the song's video on YouTube when it has none (done when its page is opened). */
  async fetchVideo(id: string): Promise<string> {
    const s = this.lib.songs.find((x) => x.id === id);
    if (!s || s.videoId || !this.fetchers) return s?.videoId ?? '';
    const videoId = await findSongVideo(this.fetchers, s);
    if (videoId) await this.update(id, { videoId });
    return videoId;
  }

  exportJson(): string {
    return JSON.stringify({ format: 'tubemarks-songs', version: 1, exportedAt: now(), songs: this.lib.songs }, null, 2);
  }

  async importJson(text: string): Promise<{ added: number; skipped: number }> {
    let data: any;
    try {
      data = JSON.parse(text);
    } catch {
      throw new Error('That file isn’t a songs backup.');
    }
    const rows: any[] = Array.isArray(data) ? data : data?.songs;
    if (!Array.isArray(rows)) throw new Error('That file isn’t a songs backup.');
    const fresh: Song[] = [];
    for (const r of rows) {
      if (!r || typeof r.title !== 'string' || !r.title.trim()) continue;
      const s = blankSong({ ...r, id: crypto.randomUUID() });
      if (this.find(s) || fresh.some((x) => sameSong(x, s))) continue;
      fresh.push(s);
    }
    await this.put(fresh);
    return { added: fresh.length, skipped: rows.length - fresh.length };
  }
}

/** Fills the song's empty fields from its article and Wikidata item; what's already there (or typed by hand) stays. */
export function applyFacts(s: Song, page: WikiPage, facts: SongFacts | undefined): Song {
  const next: Song = { ...s, wikiUrl: wikiUrl(page.title) };
  const fill = <K extends keyof Song>(k: K, v: Song[K] | null | undefined) => {
    const cur = next[k];
    if ((cur == null || cur === '') && v != null && v !== '') next[k] = v;
  };
  fill('summary', page.summary);
  fill('coverUrl', page.imageUrl);
  if (facts) {
    fill('spotifyUrl', facts.spotifyUrl);
    fill('videoId', facts.videoId);
    fill('year', facts.year);
  }
  return next;
}

function fillBlank(s: Song, from: Song): Song {
  return {
    ...s,
    artist: s.artist || from.artist,
    album: s.album || from.album,
    composer: s.composer || from.composer,
    language: s.language || from.language,
    genres: s.genres.length ? s.genres : from.genres,
    year: s.year ?? from.year,
  };
}

/**
 * Each song's Wikipedia article: the one the list names, else "Title (Artist song)", else "Title (song)", else "Title".
 * Pages that aren't about a song (an album, a film, a word) are passed over.
 */
async function findArticles(f: SongFetchers, songs: Song[]): Promise<Map<string, WikiPage>> {
  const out = new Map<string, WikiPage>();
  const lead = (s: Song) => s.artist.split(/\s*(?:,|&| and | feat\.? )\s*/)[0].trim();
  const tries: ((s: Song) => string)[] = [
    (s) => wikiTitleFromUrl(s.wikiUrl) || (s.artist ? `${s.title} (${lead(s)} song)` : ''),
    (s) => `${s.title} (song)`,
    (s) => s.title,
  ];
  for (const name of tries) {
    const left = songs.filter((s) => !out.has(s.id));
    const asked = left.map((s) => [s, name(s)] as const).filter(([, t]) => t);
    if (!asked.length) break;
    const pages = await wikiPages(f, [...new Set(asked.map(([, t]) => t))]);
    for (const [s, t] of asked) {
      const p = pages.get(t);
      if (p && isSongPage(p) && mentions(p, s)) out.set(s.id, p);
    }
  }
  return out;
}

/** The article is about this song: its name matches, and it names the artist (when the song has one). */
function mentions(p: WikiPage, s: Song): boolean {
  if (normSong(p.title.replace(/\s*\((.* )?song\)$/, '')) !== normSong(s.title)) return false;
  if (!s.artist) return true;
  const text = normSong(`${p.title} ${p.description} ${p.summary}`);
  return s.artist.split(/\s*(?:,|&| and | feat\.? )\s*/).some((a) => a && text.includes(normSong(a)));
}


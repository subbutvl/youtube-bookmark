import { claimValues, parseJson, type GameFetchers, type WikiPage } from './game-sources';
import { LANGUAGES, normSong, SONG_GENRES, type Song, type SongGenre } from './song-types';

/**
 * Where song details come from, without API keys:
 * - Wikipedia: the song's article (well-known songs have one), its summary and the single's cover.
 * - Wikidata (the article's data item): Spotify track, music video, year, and for songs added from an article
 *   also the singers, composer, lyricist, album, genres and language.
 * - YouTube's search page: the song's video when Wikidata has none (most film songs).
 * Every step is optional; a song can always be filled in by hand.
 */
export type SongFetchers = GameFetchers;

type Json = Record<string, any>;

/** A page looks like it's about one song (not an album, a film or a singer). */
export const isSongPage = (p: Pick<WikiPage, 'description' | 'title'>) => {
  if (/\((.* )?song\)$/.test(p.title)) return true;
  // "1975 single by Queen", "Song from the 1992 film Roja": what it is comes before "by" or "from".
  const head = p.description.split(/\s+(?:by|from|performed|recorded|written|sung|composed|on|off)\s+/i)[0];
  return /\b(song|single)\b/i.test(head) && !/\balbum\b/i.test(head);
};

export interface WikiHit {
  title: string;
  description: string;
  thumbUrl: string;
}

/** Searches Wikipedia for songs by name. */
export async function searchSongs(f: SongFetchers, q: string, n = 8): Promise<WikiHit[]> {
  const r = parseJson(await f.get(`https://en.wikipedia.org/w/rest.php/v1/search/page?q=${encodeURIComponent(`${q} song`)}&limit=${n * 2}`));
  const hits: WikiHit[] = (r.pages ?? []).map((p: Json) => ({
    title: String(p.title ?? ''),
    description: String(p.description ?? ''),
    thumbUrl: p.thumbnail?.url ? (String(p.thumbnail.url).startsWith('//') ? `https:${p.thumbnail.url}` : String(p.thumbnail.url)) : '',
  }));
  return hits.filter((h) => isSongPage(h)).slice(0, n);
}

/** What Wikidata knows about a song. People, album, genre and language are item ids, named later. */
export interface SongFacts {
  qid: string;
  spotifyUrl: string;
  videoId: string;
  year: number | null;
  performerIds: string[];
  composerIds: string[];
  lyricistIds: string[];
  albumIds: string[];
  genreIds: string[];
  languageIds: string[];
}

const ids = (e: Json, prop: string): string[] => claimValues(e, prop).map((v) => v.id).filter(Boolean);
const str = (e: Json, prop: string): string => {
  const v = claimValues(e, prop)[0];
  return typeof v === 'string' ? v : '';
};

/** Reads Wikidata items (up to 50 at once). */
export async function songFacts(f: SongFetchers, qids: string[]): Promise<Map<string, SongFacts>> {
  const out = new Map<string, SongFacts>();
  const want = [...new Set(qids.filter(Boolean))];
  for (let i = 0; i < want.length; i += 50) {
    const r = parseJson(await f.get(`https://www.wikidata.org/w/api.php?format=json&origin=*&action=wbgetentities&props=claims&ids=${want.slice(i, i + 50).join('|')}`));
    for (const [qid, e] of Object.entries<Json>(r.entities ?? {})) {
      if (e.missing !== undefined) continue;
      const spotify = str(e, 'P2207');
      const date = claimValues(e, 'P577').map((v) => String(v.time ?? '').match(/^[+-](\d{4})/)?.[1]).filter(Boolean).map(Number);
      out.set(qid, {
        qid,
        spotifyUrl: spotify ? `https://open.spotify.com/track/${spotify}` : '',
        videoId: str(e, 'P1651'),
        year: date.length ? Math.min(...date) : null,
        performerIds: ids(e, 'P175'),
        composerIds: ids(e, 'P86'),
        lyricistIds: ids(e, 'P676'),
        albumIds: ids(e, 'P361'),
        genreIds: ids(e, 'P136'),
        languageIds: ids(e, 'P407'),
      });
    }
  }
  return out;
}

// ---------- Wikidata labels to this app's filters ----------

const GENRE_RULES: [RegExp, SongGenre][] = [
  [/hip ?hop|rap\b|trap\b|grime|drill/i, 'hiphop'],
  [/r&b|rhythm and blues|soul|funk|motown|gospel|disco/i, 'rnb'],
  [/heavy metal|metal\b|thrash|grunge/i, 'metal'],
  [/punk|emo\b/i, 'punk'],
  [/electro|dance|house|techno|trance|edm|dubstep|synth|eurodance/i, 'elec'],
  [/jazz|swing|bebop/i, 'jazz'],
  [/blues/i, 'blues'],
  [/country|bluegrass|americana/i, 'country'],
  [/folk/i, 'folk'],
  [/reggae|ska|dancehall/i, 'reggae'],
  [/latin|reggaeton|salsa|bossa|samba|bachata|cumbia/i, 'latin'],
  [/indie|alternative/i, 'indie'],
  [/filmi|film score|soundtrack|film song/i, 'film'],
  [/classical|carnatic|hindustani|opera/i, 'classical'],
  [/devotional|bhajan|qawwali|christian/i, 'devo'],
  [/ghazal|sufi/i, 'ghazal'],
  [/rock|britpop|new wave/i, 'rock'],
  [/pop/i, 'pop'],
];
export function songGenresFrom(labels: string[]): SongGenre[] {
  const out = new Set<SongGenre>();
  for (const l of labels) {
    const rule = GENRE_RULES.find(([re]) => re.test(l));
    if (rule) out.add(rule[1]);
  }
  return (Object.keys(SONG_GENRES) as SongGenre[]).filter((g) => out.has(g));
}

export function languageFrom(labels: string[]): string {
  for (const l of labels) {
    const k = l.trim().toLowerCase();
    const code = Object.entries(LANGUAGES).find(([, name]) => name.toLowerCase() === k)?.[0];
    if (code) return code;
  }
  return '';
}

// ---------- YouTube ----------

function jsonText(s: string): string {
  try {
    return JSON.parse(`"${s}"`);
  } catch {
    return s;
  }
}

export interface VideoHit {
  videoId: string;
  title: string;
  channel: string;
}

/** The videos on a YouTube search results page, in order. */
export function parseVideoResults(html: string, max = 10): VideoHit[] {
  const hits: VideoHit[] = [];
  const re = /"videoRenderer":\{"videoId":"([\w-]{11})"([\s\S]{0,4000}?)"title":\{"runs":\[\{"text":"((?:[^"\\]|\\.)*)"([\s\S]{0,3000}?)"(?:ownerText|longBylineText)":\{"runs":\[\{"text":"((?:[^"\\]|\\.)*)"/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(html)) && hits.length < max) {
    if (hits.some((h) => h.videoId === m![1])) continue;
    hits.push({ videoId: m[1], title: jsonText(m[3]), channel: jsonText(m[5]) });
  }
  return hits;
}

export async function searchYouTube(f: SongFetchers, q: string, max = 8): Promise<VideoHit[]> {
  return parseVideoResults(await f.get(`https://www.youtube.com/results?search_query=${encodeURIComponent(q)}&hl=en`), max);
}

/** The best video for a song: one whose title names the song, preferring official ones; else the first result. */
export function pickSongVideo(hits: VideoHit[], title: string): string {
  const name = normSong(title);
  const named = hits.filter((h) => normSong(h.title).includes(name));
  const pool = named.length ? named : hits;
  return (pool.find((h) => /official|video song|lyric|audio|topic/i.test(`${h.title} ${h.channel}`) && !/cover|karaoke|reaction|instrumental/i.test(h.title)) ?? pool[0])?.videoId ?? '';
}

export async function findSongVideo(f: SongFetchers, s: Pick<Song, 'title' | 'artist' | 'album' | 'language'>): Promise<string> {
  const film = s.language && s.language !== 'en' && s.album ? s.album : '';
  const q = `${s.title} ${s.artist} ${film} ${s.language === 'en' ? 'official' : 'video song'}`.replace(/\s+/g, ' ').trim();
  return pickSongVideo(await searchYouTube(f, q), s.title);
}

/** Title and channel of a YouTube video, from its oEmbed page. */
export async function youtubeOembed(f: SongFetchers, videoId: string): Promise<{ title: string; channel: string } | null> {
  try {
    const r = parseJson(await f.get(`https://www.youtube.com/oembed?format=json&url=${encodeURIComponent(`https://www.youtube.com/watch?v=${videoId}`)}`));
    return r.title ? { title: String(r.title), channel: String(r.author_name ?? '') } : null;
  } catch {
    return null;
  }
}

// ---------- Spotify ----------

export const spotifyTrackUrl = (text: string): string => {
  const m = text.match(/open\.spotify\.com\/(?:intl-[\w-]+\/)?track\/([A-Za-z0-9]{22})/);
  return m ? `https://open.spotify.com/track/${m[1]}` : '';
};

/** Name and cover of a Spotify track, from its oEmbed page. */
export async function spotifyOembed(f: SongFetchers, url: string): Promise<{ title: string; thumbUrl: string } | null> {
  try {
    const r = parseJson(await f.get(`https://open.spotify.com/oembed?url=${encodeURIComponent(url)}`));
    return r.title ? { title: String(r.title), thumbUrl: String(r.thumbnail_url ?? '') } : null;
  } catch {
    return null;
  }
}

// ---------- links shown on a song ----------

export interface ShownLink {
  label: string;
  url: string;
  /** False for search pages offered when the song has no link of that kind. */
  found: boolean;
}

/** The song's own links first, then searches on the music services. */
export function songLinks(s: Pick<Song, 'title' | 'artist' | 'language' | 'spotifyUrl' | 'wikiUrl' | 'videoId'>): ShownLink[] {
  const q = encodeURIComponent(`${s.title} ${s.artist}`.trim());
  const indian = ['ta', 'hi', 'te', 'ml', 'kn', 'bn', 'pa', 'mr', 'ur'].includes(s.language);
  return [
    s.spotifyUrl ? { label: 'Spotify', url: s.spotifyUrl, found: true } : { label: 'Search Spotify', url: `https://open.spotify.com/search/${q}`, found: false },
    { label: 'YouTube Music', url: s.videoId ? `https://music.youtube.com/watch?v=${s.videoId}` : `https://music.youtube.com/search?q=${q}`, found: !!s.videoId },
    { label: 'Search Apple Music', url: `https://music.apple.com/search?term=${q}`, found: false },
    indian ? { label: 'Search JioSaavn', url: `https://www.jiosaavn.com/search/${q}`, found: false } : null,
    s.wikiUrl ? { label: 'Wikipedia', url: s.wikiUrl, found: true } : null,
    { label: 'Lyrics', url: `https://www.google.com/search?q=${encodeURIComponent(`${s.title} ${s.artist} lyrics`)}`, found: false },
  ].filter((l): l is ShownLink => !!l);
}

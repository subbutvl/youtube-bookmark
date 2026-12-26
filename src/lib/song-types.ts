/** Songs live in their own library; their links (YouTube, Spotify, Wikipedia, lyrics) never go to Links, YouTube or Wikipedia. */

export const SONG_GENRES = {
  pop: 'Pop', rock: 'Rock', hiphop: 'Hip hop', rnb: 'R&B / Soul', elec: 'Electronic / Dance', jazz: 'Jazz', blues: 'Blues',
  country: 'Country', folk: 'Folk', metal: 'Metal', punk: 'Punk', reggae: 'Reggae', latin: 'Latin', indie: 'Indie',
  film: 'Film song', classical: 'Classical', devo: 'Devotional', ghazal: 'Ghazal / Sufi',
} as const;
export type SongGenre = keyof typeof SONG_GENRES;

/** Languages a song can be in (ISO 639-1); any other code shows as typed. */
export const LANGUAGES: Record<string, string> = {
  en: 'English', ta: 'Tamil', hi: 'Hindi', te: 'Telugu', ml: 'Malayalam', kn: 'Kannada', bn: 'Bengali', pa: 'Punjabi', mr: 'Marathi',
  ur: 'Urdu', es: 'Spanish', pt: 'Portuguese', fr: 'French', it: 'Italian', de: 'German', ko: 'Korean', ja: 'Japanese', ar: 'Arabic', is: 'Icelandic',
  instr: 'Instrumental',
};
export const languageLabel = (code: string) => LANGUAGES[code] ?? code;

export type ListenStatus = 'none' | 'loved' | 'later';
export const LISTEN_LABELS: Record<ListenStatus, string> = { none: 'No status', loved: 'Loved', later: 'Listen later' };

export type SongStatus = 'pending' | 'ok' | 'failed' | 'manual';

export interface SongLink {
  label: string;
  url: string;
}

export interface Song {
  id: string;
  title: string;
  /** Singers or band, as shown ("A. R. Rahman", "Queen"). */
  artist: string;
  /** The album, or for a film song the film. */
  album: string;
  year: number | null;
  /** ISO 639-1 code, e.g. ta. */
  language: string;
  genres: SongGenre[];
  /** Music director or composer. */
  composer: string;
  lyricist: string;
  /** YouTube video id of the song. */
  videoId: string;
  spotifyUrl: string;
  wikiUrl: string;
  /** Other pages about the song. Kept here, never in the Links tab. */
  links: SongLink[];
  coverUrl: string;
  summary: string;
  /** Place in the starter list; null for songs added by hand. */
  rank: number | null;
  status: ListenStatus;
  myRating: number | null;
  notes: string;
  createdAt: string;
  updatedAt: string;
  fetchedAt: string | null;
  metadataStatus: SongStatus;
}

export interface SongLibrary {
  songs: Song[];
}

export function blankSong(patch: Partial<Song> = {}): Song {
  const at = new Date().toISOString();
  return {
    id: crypto.randomUUID(),
    title: '',
    artist: '',
    album: '',
    year: null,
    language: '',
    genres: [],
    composer: '',
    lyricist: '',
    videoId: '',
    spotifyUrl: '',
    wikiUrl: '',
    links: [],
    coverUrl: '',
    summary: '',
    rank: null,
    status: 'none',
    myRating: null,
    notes: '',
    createdAt: at,
    updatedAt: at,
    fetchedAt: null,
    metadataStatus: 'manual',
    ...patch,
  };
}

export const normSong = (s: string) => s.toLowerCase().replace(/^the\s+/, '').replace(/\s*\([^)]*\)\s*$/, '').replace(/[^\p{L}\p{N}]+/gu, '');

/** Same song, for blocking duplicates: same name, and the same artist when both are known. */
export function sameSong(a: Pick<Song, 'title' | 'artist'>, b: Pick<Song, 'title' | 'artist'>): boolean {
  if (normSong(a.title) !== normSong(b.title)) return false;
  if (!a.artist.trim() || !b.artist.trim()) return true;
  const x = normSong(a.artist);
  const y = normSong(b.artist);
  return x === y || x.includes(y) || y.includes(x);
}

/** The picture shown for a song: its cover, else its video's thumbnail. */
export const songCover = (s: Pick<Song, 'coverUrl' | 'videoId'>) => s.coverUrl || (s.videoId ? `https://i.ytimg.com/vi/${s.videoId}/hqdefault.jpg` : '');

/** "1980s", for the decade filter. */
export const decadeOf = (year: number | null) => (year == null ? '' : `${Math.floor(year / 10) * 10}s`);

/**
 * Each artist named in "A, B feat. C", for the artist filter. Featured artists are always split off; commas and "&" only
 * split film-song credits ("S. P. Balasubrahmanyam, S. Janaki"), since band names have them too ("Earth, Wind & Fire").
 */
export function artistsOf(artist: string, language = ''): string[] {
  const credits = language && language !== 'en' && language !== 'instr';
  const re = credits ? /\s*(?:,|&|\bfeat\.?|\bft\.)\s*/i : /\s+(?:feat\.?|ft\.)\s+/i;
  return artist.split(re).map((s) => s.trim()).filter(Boolean);
}

/** Splits a video title like "Queen – Bohemian Rhapsody (Official Video)" into artist and title. */
export function splitVideoTitle(text: string, channel = ''): { title: string; artist: string } {
  const clean = text
    .replace(/\s*[([][^)\]]*(official|video|audio|lyric|hd|4k|remaster|full song|visuali[sz]er|mv)[^)\]]*[)\]]/gi, '')
    .replace(/\s*\|.*$/, '')
    .trim();
  const m = clean.match(/^(.+?)\s+[-–—]\s+(.+)$/);
  if (m) return { artist: m[1].trim(), title: m[2].replace(/^["“]|["”]$/g, '').trim() };
  return { title: clean.replace(/^["“]|["”]$/g, ''), artist: channel.replace(/\s*-\s*Topic$/, '').replace(/VEVO$/i, '').trim() };
}

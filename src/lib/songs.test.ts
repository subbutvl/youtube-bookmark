import { describe, expect, it } from 'vitest';
import { isSongPage, parseVideoResults, pickSongVideo, songGenresFrom, songLinks, spotifyTrackUrl } from './song-sources';
import { SongStore, topSongs } from './song-store';
import { TOP_SONGS_TEXT } from './songs-top';
import { artistsOf, blankSong, decadeOf, LANGUAGES, sameSong, SONG_GENRES, songCover, splitVideoTitle } from './song-types';
import { MemoryStorage } from './storage';

describe('starter list', () => {
  const list = topSongs();
  const by = (lang: string) => list.filter((s) => s.language === lang).length;

  const section = (name: string) => {
    const lines = TOP_SONGS_TEXT.split('\n');
    const from = lines.findIndex((l) => l.startsWith(`# ${name}`));
    const to = lines.findIndex((l, i) => i > from && l.startsWith('#'));
    return lines.slice(from + 1, to < 0 ? undefined : to).filter((l) => l.includes('|'));
  };

  it('has each section at the size Subbu asked for', () => {
    expect(section('English').length).toBeGreaterThanOrEqual(235);
    expect(section('Tamil')).toHaveLength(150);
    expect(section('Hindi')).toHaveLength(100);
    for (const name of ['Malayalam', 'Telugu', 'Spanish', 'Korean']) expect(section(name), name).toHaveLength(50);
    expect(section('Independent')).toHaveLength(150);
    expect(by('ml')).toBeGreaterThanOrEqual(50);
    expect(by('te')).toBe(50);
  });

  it('marks every independent song as indie and none as a film song', () => {
    for (const l of section('Independent')) expect(l.split('|')[4], l).toMatch(/\bindie\b/);
    for (const l of section('Independent')) expect(l.split('|')[4], l).not.toMatch(/\bfilm\b/);
  });

  it('has a name, artist, year, language and genre for every song, and no duplicates', () => {
    const seen: typeof list = [];
    for (const s of list) {
      expect(s.title, JSON.stringify(s)).toBeTruthy();
      expect(s.artist, s.title).toBeTruthy();
      expect(s.year! >= 1940 && s.year! <= 2026, s.title).toBe(true);
      expect(LANGUAGES[s.language], `${s.title}: ${s.language}`).toBeTruthy();
      expect(s.genres.length, s.title).toBeGreaterThan(0);
      for (const g of s.genres) expect(g in SONG_GENRES).toBe(true);
      expect(seen.find((x) => sameSong(x, s)), s.title).toBeUndefined();
      seen.push(s);
    }
  });

  it('gives film songs their film and composer', () => {
    for (const s of list.filter((x) => x.genres.includes('film'))) {
      expect(s.composer, s.title).toBeTruthy();
      expect(s.album, s.title).toBeTruthy();
    }
    expect(list.find((s) => s.title === 'Chinna Chinna Aasai')).toMatchObject({ album: 'Roja', composer: 'A. R. Rahman', year: 1992 });
  });
});

describe('song helpers', () => {
  it('splits video titles into artist and song', () => {
    expect(splitVideoTitle('Queen – Bohemian Rhapsody (Official Video Remastered)')).toEqual({ artist: 'Queen', title: 'Bohemian Rhapsody' });
    expect(splitVideoTitle('Kesariya | Brahmāstra | Arijit Singh', 'Sony Music India')).toEqual({ title: 'Kesariya', artist: 'Sony Music India' });
    expect(splitVideoTitle('Yellow', 'Coldplay - Topic')).toEqual({ title: 'Yellow', artist: 'Coldplay' });
  });

  it('splits credits for the artist filter', () => {
    expect(artistsOf('S. P. Balasubrahmanyam, S. Janaki', 'ta')).toEqual(['S. P. Balasubrahmanyam', 'S. Janaki']);
    expect(artistsOf('Earth, Wind & Fire', 'en')).toEqual(['Earth, Wind & Fire']);
    expect(artistsOf('Daft Punk feat. Pharrell Williams', 'en')).toEqual(['Daft Punk', 'Pharrell Williams']);
  });

  it('treats the same song by the same artist as a duplicate', () => {
    expect(sameSong({ title: 'Yesterday', artist: 'The Beatles' }, { title: 'yesterday', artist: 'Beatles' })).toBe(true);
    expect(sameSong({ title: 'Hallelujah', artist: 'Leonard Cohen' }, { title: 'Hallelujah', artist: 'Jeff Buckley' })).toBe(false);
  });

  it('knows a song article from an album or a film', () => {
    expect(isSongPage({ title: 'Bohemian Rhapsody', description: '1975 single by Queen' })).toBe(true);
    expect(isSongPage({ title: 'Imagine (John Lennon song)', description: '' })).toBe(true);
    expect(isSongPage({ title: 'Thriller (album)', description: '1982 studio album by Michael Jackson' })).toBe(false);
    expect(isSongPage({ title: 'Roja', description: '1992 film by Mani Ratnam' })).toBe(false);
    expect(isSongPage({ title: 'Ed Sheeran', description: 'English singer-songwriter (born 1991)' })).toBe(false);
  });

  it('maps Wikidata genres', () => {
    expect(songGenresFrom(['hard rock', 'pop music', 'contemporary R&B', 'filmi', 'hip hop music'])).toEqual(['pop', 'rock', 'hiphop', 'rnb', 'film']);
  });

  it('reads Spotify links and builds the music links', () => {
    expect(spotifyTrackUrl('https://open.spotify.com/intl-de/track/4u7EnebtmKWzUH433cf5Qv?si=x')).toBe('https://open.spotify.com/track/4u7EnebtmKWzUH433cf5Qv');
    const labels = songLinks({ title: 'Roja', artist: 'SPB', language: 'ta', spotifyUrl: '', wikiUrl: '', videoId: 'abcdefghijk' }).map((l) => l.label);
    expect(labels).toContain('Search JioSaavn');
    expect(labels).toContain('YouTube Music');
    expect(songCover({ coverUrl: '', videoId: 'abcdefghijk' })).toBe('https://i.ytimg.com/vi/abcdefghijk/hqdefault.jpg');
    expect(decadeOf(1987)).toBe('1980s');
  });
});

const ytPage = (hits: [string, string, string][]) =>
  hits.map(([id, title, ch]) => `"videoRenderer":{"videoId":"${id}","thumbnail":{},"title":{"runs":[{"text":"${title}"}]},"x":1,"ownerText":{"runs":[{"text":"${ch}"}]}}`).join(',');

describe('YouTube results', () => {
  it('reads videos and picks the official one that names the song', () => {
    const html = ytPage([
      ['aaaaaaaaaaa', 'Kesariya cover by me', 'Someone'],
      ['bbbbbbbbbbb', 'Kesariya - Brahmāstra | Official Video', 'Sony Music India'],
      ['ccccccccccc', 'Other song', 'X'],
    ]);
    const hits = parseVideoResults(html);
    expect(hits.map((h) => h.videoId)).toEqual(['aaaaaaaaaaa', 'bbbbbbbbbbb', 'ccccccccccc']);
    expect(hits[1].channel).toBe('Sony Music India');
    expect(pickSongVideo(hits, 'Kesariya')).toBe('bbbbbbbbbbb');
  });
});

describe('SongStore', () => {
  const noWiki = JSON.stringify({ query: { pages: [] } });
  const fetchers = (log: string[] = []) => ({
    get: async (url: string) => {
      log.push(url);
      if (url.includes('youtube.com/results')) return ytPage([['vvvvvvvvvvv', 'Song Official Video', 'Label']]);
      if (url.includes('wikidata')) return JSON.stringify({ entities: {} });
      return noWiki;
    },
  });

  it('adds the starter list once and finds videos for songs without an article', async () => {
    const storage = new MemoryStorage();
    const store = new SongStore(storage.songs, fetchers(), async () => {});
    await store.init();
    const first = await store.addTop();
    expect(first.added).toBe(topSongs().length);
    expect((await store.addTop()).added).toBe(0);
    // The starter list is looked up in the background as soon as it's added.
    while (store.progress) await new Promise((r) => setTimeout(r, 0));
    const ids = store.getSnapshot().songs.slice(0, 3).map((s) => s.id);
    for (const id of ids) {
      const s = store.getSnapshot().songs.find((x) => x.id === id)!;
      expect(s.videoId).toBe('vvvvvvvvvvv');
      expect(s.metadataStatus).toBe('ok');
    }
  });

  it('adds only the new songs for someone who added the first 490 already', async () => {
    const store = new SongStore(new MemoryStorage().songs, null);
    await store.init();
    const all = topSongs();
    const earlier = all.slice(0, 490).map((s, i) => ({ ...s, status: i === 0 ? ('loved' as const) : s.status }));
    for (const s of earlier) await store.addManual(s);
    const r = await store.addTop();
    expect(r).toEqual({ added: all.length - 490, skipped: 490 });
    expect(store.getSnapshot().songs).toHaveLength(all.length);
    expect(store.getSnapshot().songs.find((s) => s.title === 'Bohemian Rhapsody')?.status).toBe('loved');
  });

  it('turns a pasted YouTube link into a filled-in draft', async () => {
    const store = new SongStore(new MemoryStorage().songs, {
      get: async (url: string) => (url.includes('oembed') ? JSON.stringify({ title: 'Coldplay - Yellow (Official Video)', author_name: 'Coldplay' }) : noWiki),
    });
    const r = await store.search('https://www.youtube.com/watch?v=yKNxeF4KMsY');
    expect(r.draft).toMatchObject({ title: 'Yellow', artist: 'Coldplay', videoId: 'yKNxeF4KMsY' });
  });

  it('keeps both of two changes made one right after the other', async () => {
    const store = new SongStore(new MemoryStorage().songs, null);
    const { song } = await store.addManual(blankSong({ title: 'Roja', artist: 'SPB' }));
    await Promise.all([store.update(song.id, { notes: 'lovely' }), store.update(song.id, { status: 'loved' })]);
    expect(store.getSnapshot().songs[0]).toMatchObject({ notes: 'lovely', status: 'loved' });
  });

  it('offers a pasted Wikipedia link only when it is about a song', async () => {
    const page = (title: string, description: string) => JSON.stringify({ query: { pages: [{ title, description, extract: '', pageprops: {} }] } });
    const film = new SongStore(new MemoryStorage().songs, { get: async () => page('Roja', '1992 film by Mani Ratnam') });
    expect((await film.search('https://en.wikipedia.org/wiki/Roja')).candidates).toEqual([]);
    const song = new SongStore(new MemoryStorage().songs, { get: async () => page('Yellow (Coldplay song)', '2000 single by Coldplay') });
    expect((await song.search('https://en.wikipedia.org/wiki/Yellow_(Coldplay_song)')).candidates).toHaveLength(1);
  });

  it('keeps a status changed while the lookup runs, and blocks duplicates', async () => {
    const store = new SongStore(new MemoryStorage().songs, fetchers(), async () => {});
    await store.init();
    const { song } = await store.addManual(blankSong({ title: 'Yellow', artist: 'Coldplay', metadataStatus: 'pending' }));
    const run = store.fetchDetails([song.id]);
    await store.update(song.id, { status: 'loved' });
    await run;
    expect(store.getSnapshot().songs[0]).toMatchObject({ status: 'loved', videoId: 'vvvvvvvvvvv' });
    expect((await store.addManual(blankSong({ title: 'yellow', artist: 'Coldplay' }))).existed).toBe(true);
  });
});
